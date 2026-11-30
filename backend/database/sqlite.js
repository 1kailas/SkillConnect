import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Database path from environment or default
const dbPath = process.env.SQLITE_DB_PATH 
  ? path.resolve(process.cwd(), process.env.SQLITE_DB_PATH)
  : path.resolve(__dirname, '../database.sqlite');

// Ensure directory exists
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

function createDatabaseWrapper(filePath) {
  const syncDb = new DatabaseSync(filePath);

  return {
    _raw: syncDb,
    pragma(str) {
      return syncDb.exec(`PRAGMA ${str};`);
    },
    exec(sql) {
      return syncDb.exec(sql);
    },
    prepare(sql) {
      const stmt = syncDb.prepare(sql);
      return {
        run(...args) {
          if (args.length === 1 && Array.isArray(args[0])) {
            return stmt.run(...args[0]);
          }
          return stmt.run(...args);
        },
        all(...args) {
          if (args.length === 1 && Array.isArray(args[0])) {
            return stmt.all(...args[0]);
          }
          return stmt.all(...args);
        },
        get(...args) {
          if (args.length === 1 && Array.isArray(args[0])) {
            return stmt.get(...args[0]);
          }
          return stmt.get(...args);
        }
      };
    },
    close() {
      return syncDb.close();
    }
  };
}

let db = null;

export const getDB = () => {
  if (!db) {
    db = createDatabaseWrapper(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initTables(db);
  }
  return db;
};

export const closeDB = () => {
  if (db) {
    try {
      db.close();
    } catch (e) {
      console.error('Error closing SQLite DB:', e);
    }
    db = null;
  }
};

export const connectDB = async () => {
  const database = getDB();
  console.log(`✅ SQLite Connected: ${dbPath}`);
  return database;
};

// Generate 24-character hex ID (MongoDB ObjectId format compatible)
export const generateId = () => {
  return crypto.randomBytes(12).toString('hex');
};

// Calculate Haversine distance in meters
function getHaversineDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

// Helper to access nested property in object (e.g. 'location.city')
function getNestedValue(obj, pathStr) {
  if (!obj || typeof obj !== 'object') return undefined;
  if (!pathStr.includes('.')) return obj[pathStr];
  const parts = pathStr.split('.');
  let curr = obj;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (curr === null || curr === undefined) return undefined;
    if (Array.isArray(curr)) {
      const restPath = parts.slice(i).join('.');
      const results = [];
      for (const item of curr) {
        const val = getNestedValue(item, restPath);
        if (val !== undefined) results.push(val);
      }
      return results.length > 0 ? results : undefined;
    }
    curr = curr[part];
  }
  return curr;
}

// Helper to set nested property in object
function setNestedValue(obj, pathStr, value) {
  if (!pathStr.includes('.')) {
    obj[pathStr] = value;
    return;
  }
  const parts = pathStr.split('.');
  let curr = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!curr[part] || typeof curr[part] !== 'object') {
      curr[part] = {};
    }
    curr = curr[part];
  }
  curr[parts[parts.length - 1]] = value;
}

// Match document against a query object
function matchDocument(doc, query) {
  if (!query || Object.keys(query).length === 0) return true;

  for (const key of Object.keys(query)) {
    const condition = query[key];

    // Handle $or
    if (key === '$or' && Array.isArray(condition)) {
      const orMatched = condition.some(subQuery => matchDocument(doc, subQuery));
      if (!orMatched) return false;
      continue;
    }

    // Handle $and
    if (key === '$and' && Array.isArray(condition)) {
      const andMatched = condition.every(subQuery => matchDocument(doc, subQuery));
      if (!andMatched) return false;
      continue;
    }

    let docVal = getNestedValue(doc, key);
    if (key === 'isActive' && docVal === undefined) {
      docVal = true;
    }

    // Regex directly as RegExp object
    if (condition instanceof RegExp) {
      if (Array.isArray(docVal)) {
        if (!docVal.some(item => condition.test(typeof item === 'object' ? item.name || '' : String(item)))) return false;
      } else {
        if (!condition.test(docVal !== undefined && docVal !== null ? String(docVal) : '')) return false;
      }
      continue;
    }

    // Object conditions like { $in, $regex, $gte, etc. }
    if (condition && typeof condition === 'object' && !Array.isArray(condition)) {
      // $near geospatial query
      if (condition.$near) {
        const near = condition.$near;
        const coords = near.$geometry?.coordinates; // [lng, lat]
        const maxDist = near.$maxDistance || 50000;
        const docCoords = doc.location?.coordinates;
        if (!coords || !docCoords || docCoords.length < 2) return false;
        const dist = getHaversineDistanceMeters(coords[1], coords[0], docCoords[1], docCoords[0]);
        if (dist > maxDist) return false;
        continue;
      }

      // $regex operator
      if (condition.$regex) {
        const flags = condition.$options || 'i';
        const regex = new RegExp(condition.$regex, flags);
        if (Array.isArray(docVal)) {
          if (!docVal.some(item => regex.test(typeof item === 'object' ? item.name || '' : String(item)))) return false;
        } else {
          if (!regex.test(docVal !== undefined && docVal !== null ? String(docVal) : '')) return false;
        }
        continue;
      }

      // $in operator
      if (condition.$in && Array.isArray(condition.$in)) {
        const inValues = condition.$in;
        let matched = false;

        if (Array.isArray(docVal)) {
          matched = docVal.some(item => {
            const itemVal = typeof item === 'object' ? item.name || item : item;
            return inValues.some(target => {
              if (target instanceof RegExp) return target.test(String(itemVal));
              return String(target).toLowerCase() === String(itemVal).toLowerCase();
            });
          });
        } else {
          matched = inValues.some(target => {
            if (target instanceof RegExp) return target.test(String(docVal || ''));
            return String(target).toLowerCase() === String(docVal || '').toLowerCase();
          });
        }
        if (!matched) return false;
        continue;
      }

      // $all operator
      if (condition.$all && Array.isArray(condition.$all)) {
        if (!Array.isArray(docVal)) return false;
        const allMatched = condition.$all.every(val => {
          const targetId = typeof val === 'object' && val !== null ? String(val._id || val.id || val) : String(val);
          return docVal.some(item => {
            const itemId = typeof item === 'object' && item !== null ? String(item._id || item.worker || item.id || item) : String(item);
            return itemId === targetId;
          });
        });
        if (!allMatched) return false;
        continue;
      }

      // Comparison operators (supports both numeric and Date/ISO-date comparisons)
      const toComparable = (a, b) => {
        const isDateInput = b instanceof Date ||
          (typeof b === 'string' && /^\d{4}-\d{2}-\d{2}/.test(b)) ||
          (typeof a === 'string' && /^\d{4}-\d{2}-\d{2}/.test(a));
        if (isDateInput) {
          const ta = new Date(a).getTime();
          const tb = new Date(b).getTime();
          return [ta, tb];
        }
        return [Number(a), Number(b)];
      };

      if (condition.$gte !== undefined) {
        if (docVal === undefined || docVal === null) return false;
        const [a, b] = toComparable(docVal, condition.$gte);
        if (!Number.isFinite(a) || !Number.isFinite(b) || a < b) return false;
      }
      if (condition.$gt !== undefined) {
        if (docVal === undefined || docVal === null) return false;
        const [a, b] = toComparable(docVal, condition.$gt);
        if (!Number.isFinite(a) || !Number.isFinite(b) || a <= b) return false;
      }
      if (condition.$lte !== undefined) {
        if (docVal === undefined || docVal === null) return false;
        const [a, b] = toComparable(docVal, condition.$lte);
        if (!Number.isFinite(a) || !Number.isFinite(b) || a > b) return false;
      }
      if (condition.$lt !== undefined) {
        if (docVal === undefined || docVal === null) return false;
        const [a, b] = toComparable(docVal, condition.$lt);
        if (!Number.isFinite(a) || !Number.isFinite(b) || a >= b) return false;
      }
      if (condition.$ne !== undefined) {
        if (String(docVal) === String(condition.$ne)) return false;
      }
      continue;
    }

    // Direct equality comparison
    if (Array.isArray(docVal)) {
      const match = docVal.some(item => {
        if (typeof item === 'object' && item !== null) {
          if (item._id && String(item._id) === String(condition)) return true;
          if (item.worker && String(item.worker) === String(condition)) return true;
          return false;
        }
        return String(item) === String(condition);
      });
      if (!match) return false;
    } else {
      if (docVal === undefined && condition !== undefined) return false;
      const targetCond = typeof condition === 'object' && condition !== null ? String(condition._id || condition.id || condition) : String(condition);
      if (typeof docVal === 'object' && docVal !== null) {
        const idVal = docVal._id !== undefined ? docVal._id : docVal.id;
        if (idVal !== undefined) {
          if (String(idVal) !== targetCond) return false;
        } else if (String(docVal) !== targetCond) {
          return false;
        }
      } else if (String(docVal) !== targetCond) {
        return false;
      }
    }
  }

  return true;
}

// Enhance arrays with Mongoose-like subdocument methods (.id, .pull)
function wrapSubdocumentArray(arr) {
  if (!Array.isArray(arr)) return arr;

  Object.defineProperty(arr, 'id', {
    value: function(subId) {
      if (!subId) return null;
      return this.find(item => item && (String(item._id) === String(subId) || String(item.id) === String(subId))) || null;
    },
    enumerable: false,
    configurable: true,
    writable: true
  });

  Object.defineProperty(arr, 'pull', {
    value: function(subId) {
      if (!subId) return this;
      const targetId = typeof subId === 'object' && subId._id ? subId._id : subId;
      const index = this.findIndex(item => item && (String(item._id) === String(targetId) || String(item.id) === String(targetId)));
      if (index !== -1) {
        this.splice(index, 1);
      }
      return this;
    },
    enumerable: false,
    configurable: true,
    writable: true
  });

  // Ensure items have _id
  for (const item of arr) {
    if (item && typeof item === 'object' && !item._id) {
      item._id = generateId();
    }
  }

  const origPush = arr.push;
  arr.push = function(...items) {
    for (const item of items) {
      if (item && typeof item === 'object' && !item._id) {
        item._id = generateId();
      }
    }
    return origPush.apply(this, items);
  };

  return arr;
}

// Wrap unreadCount for Chat model (support .get and .set)
function wrapUnreadCount(obj) {
  const target = obj || {};
  return {
    ...target,
    get: function(key) {
      return target[String(key)] || 0;
    },
    set: function(key, val) {
      target[String(key)] = val;
      return this;
    }
  };
}

// Document class
export class SQLiteDocument {
  constructor(data, model) {
    this._model = model;
    this._originalData = JSON.parse(JSON.stringify(data));
    this._isNew = !data._id;
    this._data = { ...data };

    if (!this._data._id) {
      this._data._id = generateId();
    }
    if (!this._data.createdAt) {
      this._data.createdAt = new Date().toISOString();
    }
    if (!this._data.updatedAt) {
      this._data.updatedAt = new Date().toISOString();
    }

    if (this._model?.tableName === 'jobs') {
      if (!this._data.applicants) this._data.applicants = [];
      if (this._data.isActive === undefined) this._data.isActive = true;
      if (!this._data.status) this._data.status = 'open';
    }
    if (this._model?.tableName === 'users') {
      if (this._data.isActive === undefined) this._data.isActive = true;
      if (this._data.isVerified === undefined) this._data.isVerified = false;
      if (!this._data.skills) this._data.skills = [];
      if (!this._data.certificates) this._data.certificates = [];
      if (!this._data.portfolio) this._data.portfolio = [];
    }
    if (this._model?.tableName === 'chats') {
      if (!this._data.participants) this._data.participants = [];
      if (!this._data.unreadCount) this._data.unreadCount = {};
      if (this._data.isActive === undefined) this._data.isActive = true;
    }
    if (this._model?.tableName === 'hirings') {
      if (!this._data.status) this._data.status = 'pending';
      if (!this._data.source) this._data.source = 'direct';
      if (this._data.sharingEnabled === undefined) this._data.sharingEnabled = false;
      if (this._data.lastLocation === undefined) this._data.lastLocation = null;
      if (!this._data.trail) this._data.trail = [];
    }

    this._setupProperties();

    return new Proxy(this, {
      set(target, prop, value) {
        if (typeof prop === 'string' && !prop.startsWith('_') && !(prop in SQLiteDocument.prototype)) {
          target._data[prop] = value;
        }
        target[prop] = value;
        return true;
      },
      get(target, prop) {
        if (prop in target) return target[prop];
        return target._data?.[prop];
      }
    });
  }

  _setupProperties() {
    for (const key of Object.keys(this._data)) {
      if (key in this) continue;

      let val = this._data[key];

      // Wrap arrays that look like subdocuments
      if (Array.isArray(val) && ['applicants', 'certificates', 'portfolio', 'skills', 'helpful'].includes(key)) {
        val = wrapSubdocumentArray(val);
        this._data[key] = val;
      }

      // Wrap unreadCount
      if (key === 'unreadCount') {
        val = wrapUnreadCount(val);
        this._data[key] = val;
      }

      Object.defineProperty(this, key, {
        get: () => this._data[key],
        set: (newVal) => {
          if (Array.isArray(newVal) && ['applicants', 'certificates', 'portfolio', 'skills', 'helpful'].includes(key)) {
            newVal = wrapSubdocumentArray(newVal);
          }
          this._data[key] = newVal;
        },
        enumerable: true,
        configurable: true
      });
    }
  }

  isModified(field) {
    if (this._isNew) return true;
    return JSON.stringify(this._data[field]) !== JSON.stringify(this._originalData[field]);
  }

  async matchPassword(enteredPassword) {
    if (!this.password || !enteredPassword) return false;
    return await bcrypt.compare(enteredPassword, this.password);
  }

  toObject() {
    const copy = JSON.parse(JSON.stringify(this._data));
    if (this._hidePassword) {
      delete copy.password;
    }
    return copy;
  }

  toJSON() {
    return this.toObject();
  }

  async save() {
    this._data.updatedAt = new Date().toISOString();

    // If password was updated and not hashed, hash it
    if (this.password && (!this._originalData.password || this.isModified('password'))) {
      if (!this.password.startsWith('$2a$') && !this.password.startsWith('$2b$')) {
        const salt = await bcrypt.genSalt(10);
        this._data.password = await bcrypt.hash(this.password, salt);
      }
    }

    const db = getDB();
    const table = this._model.tableName;

    // Build relational indexed columns
    const record = { ...this._data };
    const id = String(record._id);

    if (table === 'users') {
      if (!record.password) {
        const existingRow = db.prepare('SELECT password FROM users WHERE id = ?').get(id);
        if (existingRow && existingRow.password) {
          record.password = existingRow.password;
          this._data.password = existingRow.password;
        }
      }

      const stmt = db.prepare(`
        INSERT INTO users (id, email, phone, role, password, is_active, is_verified, created_at, updated_at, data)
        VALUES (@id, @email, @phone, @role, @password, @is_active, @is_verified, @created_at, @updated_at, @data)
        ON CONFLICT(id) DO UPDATE SET
          email = excluded.email,
          phone = excluded.phone,
          role = excluded.role,
          password = excluded.password,
          is_active = excluded.is_active,
          is_verified = excluded.is_verified,
          updated_at = excluded.updated_at,
          data = excluded.data
      `);
      stmt.run({
        id,
        email: record.email ? record.email.toLowerCase() : null,
        phone: record.phone || null,
        role: record.role || 'worker',
        password: record.password || '',
        is_active: record.isActive !== false ? 1 : 0,
        is_verified: record.isVerified ? 1 : 0,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
        data: JSON.stringify(record)
      });
    } else if (table === 'jobs') {
      const employerId = typeof record.employer === 'object' && record.employer !== null ? String(record.employer._id || '') : String(record.employer || '');
      const stmt = db.prepare(`
        INSERT INTO jobs (id, employer_id, title, category, job_type, status, is_active, created_at, updated_at, data)
        VALUES (@id, @employer_id, @title, @category, @job_type, @status, @is_active, @created_at, @updated_at, @data)
        ON CONFLICT(id) DO UPDATE SET
          employer_id = excluded.employer_id,
          title = excluded.title,
          category = excluded.category,
          job_type = excluded.job_type,
          status = excluded.status,
          is_active = excluded.is_active,
          updated_at = excluded.updated_at,
          data = excluded.data
      `);
      stmt.run({
        id,
        employer_id: employerId,
        title: record.title || '',
        category: record.category || '',
        job_type: record.jobType || '',
        status: record.status || 'open',
        is_active: record.isActive !== false ? 1 : 0,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
        data: JSON.stringify(record)
      });
    } else if (table === 'hirings') {
      const employerId = typeof record.employer === 'object' && record.employer !== null ? String(record.employer._id || '') : String(record.employer || '');
      const workerId = typeof record.worker === 'object' && record.worker !== null ? String(record.worker._id || '') : String(record.worker || '');
      const jobId = typeof record.job === 'object' && record.job !== null ? String(record.job._id || '') : String(record.job || '');
      const stmt = db.prepare(`
        INSERT INTO hirings (id, employer_id, worker_id, job_id, status, created_at, updated_at, data)
        VALUES (@id, @employer_id, @worker_id, @job_id, @status, @created_at, @updated_at, @data)
        ON CONFLICT(id) DO UPDATE SET
          employer_id = excluded.employer_id,
          worker_id = excluded.worker_id,
          job_id = excluded.job_id,
          status = excluded.status,
          updated_at = excluded.updated_at,
          data = excluded.data
      `);
      stmt.run({
        id,
        employer_id: employerId,
        worker_id: workerId,
        job_id: jobId || null,
        status: record.status || 'pending',
        created_at: record.createdAt,
        updated_at: record.updatedAt,
        data: JSON.stringify(record)
      });
    } else if (table === 'reviews') {
      const reviewerId = typeof record.reviewer === 'object' && record.reviewer !== null ? String(record.reviewer._id || '') : String(record.reviewer || '');
      const revieweeId = typeof record.reviewee === 'object' && record.reviewee !== null ? String(record.reviewee._id || '') : String(record.reviewee || '');
      const jobId = typeof record.job === 'object' && record.job !== null ? String(record.job._id || '') : String(record.job || '');
      const stmt = db.prepare(`
        INSERT INTO reviews (id, reviewer_id, reviewee_id, job_id, rating, created_at, updated_at, data)
        VALUES (@id, @reviewer_id, @reviewee_id, @job_id, @rating, @created_at, @updated_at, @data)
        ON CONFLICT(id) DO UPDATE SET
          reviewer_id = excluded.reviewer_id,
          reviewee_id = excluded.reviewee_id,
          job_id = excluded.job_id,
          rating = excluded.rating,
          updated_at = excluded.updated_at,
          data = excluded.data
      `);
      stmt.run({
        id,
        reviewer_id: reviewerId,
        reviewee_id: revieweeId,
        job_id: jobId,
        rating: Number(record.rating) || 0,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
        data: JSON.stringify(record)
      });
    } else if (table === 'notifications') {
      const recipientId = typeof record.recipient === 'object' && record.recipient !== null ? String(record.recipient._id || '') : String(record.recipient || '');
      const stmt = db.prepare(`
        INSERT INTO notifications (id, recipient_id, type, is_read, created_at, updated_at, data)
        VALUES (@id, @recipient_id, @type, @is_read, @created_at, @updated_at, @data)
        ON CONFLICT(id) DO UPDATE SET
          recipient_id = excluded.recipient_id,
          type = excluded.type,
          is_read = excluded.is_read,
          updated_at = excluded.updated_at,
          data = excluded.data
      `);
      stmt.run({
        id,
        recipient_id: recipientId,
        type: record.type || '',
        is_read: record.isRead ? 1 : 0,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
        data: JSON.stringify(record)
      });
    } else if (table === 'chats') {
      const jobId = typeof record.job === 'object' && record.job !== null ? String(record.job._id || '') : String(record.job || '');
      const stmt = db.prepare(`
        INSERT INTO chats (id, job_id, is_active, created_at, updated_at, data)
        VALUES (@id, @job_id, @is_active, @created_at, @updated_at, @data)
        ON CONFLICT(id) DO UPDATE SET
          job_id = excluded.job_id,
          is_active = excluded.is_active,
          updated_at = excluded.updated_at,
          data = excluded.data
      `);
      stmt.run({
        id,
        job_id: jobId,
        is_active: record.isActive !== false ? 1 : 0,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
        data: JSON.stringify(record)
      });
    } else if (table === 'messages') {
      const chatId = typeof record.chat === 'object' && record.chat !== null ? String(record.chat._id || '') : String(record.chat || '');
      const senderId = typeof record.sender === 'object' && record.sender !== null ? String(record.sender._id || '') : String(record.sender || '');
      const stmt = db.prepare(`
        INSERT INTO messages (id, chat_id, sender_id, created_at, updated_at, data)
        VALUES (@id, @chat_id, @sender_id, @created_at, @updated_at, @data)
        ON CONFLICT(id) DO UPDATE SET
          chat_id = excluded.chat_id,
          sender_id = excluded.sender_id,
          updated_at = excluded.updated_at,
          data = excluded.data
      `);
      stmt.run({
        id,
        chat_id: chatId,
        sender_id: senderId,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
        data: JSON.stringify(record)
      });
    } else if (table === 'contact_messages') {
      const stmt = db.prepare(`
        INSERT INTO contact_messages (id, name, email, phone, subject, message, status, created_at, updated_at, data)
        VALUES (@id, @name, @email, @phone, @subject, @message, @status, @created_at, @updated_at, @data)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          email = excluded.email,
          phone = excluded.phone,
          subject = excluded.subject,
          message = excluded.message,
          status = excluded.status,
          updated_at = excluded.updated_at,
          data = excluded.data
      `);
      stmt.run({
        id,
        name: record.name || '',
        email: record.email || '',
        phone: record.phone || null,
        subject: record.subject || '',
        message: record.message || '',
        status: record.status || 'unread',
        created_at: record.createdAt,
        updated_at: record.updatedAt,
        data: JSON.stringify(record)
      });
    } else {
      throw new Error(`Cannot persist document: unsupported table "${table}"`);
    }

    this._originalData = JSON.parse(JSON.stringify(this._data));
    this._isNew = false;
    return this;
  }

  async deleteOne() {
    const db = getDB();
    const stmt = db.prepare(`DELETE FROM ${this._model.tableName} WHERE id = ?`);
    stmt.run(String(this._data._id));
    return { acknowledged: true, deletedCount: 1 };
  }

  async populate(pathStr, selectFields) {
    await populateDocs([this], [{ path: pathStr, select: selectFields }]);
    return this;
  }
}

// Populate references helper
async function populateDocs(docs, populates) {
  if (!docs || docs.length === 0 || !populates || populates.length === 0) return docs;

  const db = getDB();

  for (const pop of populates) {
    const { path: p, select } = pop;

    const selectTokens = select ? select.split(' ').map(s => s.trim()).filter(Boolean) : null;
    const isExclusion = selectTokens && selectTokens.some(t => t.startsWith('-'));
    const excludedTokens = isExclusion ? selectTokens.map(t => t.replace('-', '')) : [];

    const pickFields = (targetObj) => {
      if (!targetObj || !selectTokens || selectTokens.length === 0) return targetObj;
      if (isExclusion) {
        const res = { ...targetObj };
        for (const f of excludedTokens) delete res[f];
        return res;
      } else {
        const res = { _id: targetObj._id };
        for (const f of selectTokens) {
          if (targetObj[f] !== undefined) res[f] = targetObj[f];
        }
        return res;
      }
    };

    // Populate user references such as employer/worker
    if (p === 'employer' || p === 'worker') {
      const userIds = [...new Set(docs.map(d => typeof d[p] === 'object' && d[p] !== null ? d[p]._id : d[p]).filter(Boolean))];
      if (userIds.length > 0) {
        const placeholders = userIds.map(() => '?').join(',');
        const rows = db.prepare(`SELECT data FROM users WHERE id IN (${placeholders})`).all(userIds);
        const map = new Map(rows.map(r => {
          const u = JSON.parse(r.data);
          delete u.password;
          return [String(u._id), pickFields(u)];
        }));

        for (const doc of docs) {
          const userId = typeof doc[p] === 'object' && doc[p] !== null ? String(doc[p]._id) : String(doc[p]);
          if (map.has(userId)) {
            doc[p] = map.get(userId);
          }
        }
      }
    }

    // Populate applicants.worker on Job
    if (p === 'applicants.worker') {
      const workerIds = [];
      for (const d of docs) {
        if (Array.isArray(d.applicants)) {
          for (const app of d.applicants) {
            const wId = typeof app.worker === 'object' && app.worker !== null ? app.worker._id : app.worker;
            if (wId) workerIds.push(String(wId));
          }
        }
      }
      const uniqueWorkerIds = [...new Set(workerIds)];
      if (uniqueWorkerIds.length > 0) {
        const placeholders = uniqueWorkerIds.map(() => '?').join(',');
        const rows = db.prepare(`SELECT data FROM users WHERE id IN (${placeholders})`).all(uniqueWorkerIds);
        const map = new Map(rows.map(r => {
          const u = JSON.parse(r.data);
          delete u.password;
          return [String(u._id), pickFields(u)];
        }));

        for (const doc of docs) {
          if (Array.isArray(doc.applicants)) {
            for (const app of doc.applicants) {
              const wId = typeof app.worker === 'object' && app.worker !== null ? String(app.worker._id) : String(app.worker);
              if (map.has(wId)) {
                app.worker = map.get(wId);
              }
            }
          }
        }
      }
    }

    // Populate reviewer / reviewee on Review
    if (p === 'reviewer' || p === 'reviewee') {
      const userIds = [...new Set(docs.map(d => typeof d[p] === 'object' && d[p] !== null ? d[p]._id : d[p]).filter(Boolean))];
      if (userIds.length > 0) {
        const placeholders = userIds.map(() => '?').join(',');
        const rows = db.prepare(`SELECT data FROM users WHERE id IN (${placeholders})`).all(userIds);
        const map = new Map(rows.map(r => {
          const u = JSON.parse(r.data);
          delete u.password;
          return [String(u._id), pickFields(u)];
        }));

        for (const doc of docs) {
          const uId = typeof doc[p] === 'object' && doc[p] !== null ? String(doc[p]._id) : String(doc[p]);
          if (map.has(uId)) {
            doc[p] = map.get(uId);
          }
        }
      }
    }

    // Populate job on Review
    if (p === 'job') {
      const jobIds = [...new Set(docs.map(d => typeof d.job === 'object' && d.job !== null ? d.job._id : d.job).filter(Boolean))];
      if (jobIds.length > 0) {
        const placeholders = jobIds.map(() => '?').join(',');
        const rows = db.prepare(`SELECT data FROM jobs WHERE id IN (${placeholders})`).all(jobIds);
        const map = new Map(rows.map(r => {
          const j = JSON.parse(r.data);
          return [String(j._id), pickFields(j)];
        }));

        for (const doc of docs) {
          const jId = typeof doc.job === 'object' && doc.job !== null ? String(doc.job._id) : String(doc.job);
          if (map.has(jId)) {
            doc.job = map.get(jId);
          }
        }
      }
    }

    // Populate participants on Chat
    if (p === 'participants') {
      const allUserIds = [];
      for (const d of docs) {
        if (Array.isArray(d.participants)) {
          for (const item of d.participants) {
            const uId = typeof item === 'object' && item !== null ? item._id : item;
            if (uId) allUserIds.push(String(uId));
          }
        }
      }
      const uniqueUserIds = [...new Set(allUserIds)];
      if (uniqueUserIds.length > 0) {
        const placeholders = uniqueUserIds.map(() => '?').join(',');
        const rows = db.prepare(`SELECT data FROM users WHERE id IN (${placeholders})`).all(uniqueUserIds);
        const map = new Map(rows.map(r => {
          const u = JSON.parse(r.data);
          delete u.password;
          return [String(u._id), pickFields(u)];
        }));

        for (const doc of docs) {
          if (Array.isArray(doc.participants)) {
            doc.participants = doc.participants.map(item => {
              const uId = typeof item === 'object' && item !== null ? String(item._id) : String(item);
              return map.get(uId) || item;
            });
          }
        }
      }
    }

    // Populate lastMessage.sender on Chat
    if (p === 'lastMessage.sender') {
      const senderIds = [...new Set(docs.map(d => d.lastMessage?.sender).filter(Boolean).map(s => typeof s === 'object' && s !== null ? s._id : s))];
      if (senderIds.length > 0) {
        const placeholders = senderIds.map(() => '?').join(',');
        const rows = db.prepare(`SELECT data FROM users WHERE id IN (${placeholders})`).all(senderIds);
        const map = new Map(rows.map(r => {
          const u = JSON.parse(r.data);
          delete u.password;
          return [String(u._id), pickFields(u)];
        }));

        for (const doc of docs) {
          if (doc.lastMessage?.sender) {
            const sId = String(typeof doc.lastMessage.sender === 'object' ? doc.lastMessage.sender._id : doc.lastMessage.sender);
            if (map.has(sId)) {
              doc.lastMessage.sender = map.get(sId);
            }
          }
        }
      }
    }

    // Populate sender on Message
    if (p === 'sender') {
      const senderIds = [...new Set(docs.map(d => typeof d.sender === 'object' && d.sender !== null ? d.sender._id : d.sender).filter(Boolean))];
      if (senderIds.length > 0) {
        const placeholders = senderIds.map(() => '?').join(',');
        const rows = db.prepare(`SELECT data FROM users WHERE id IN (${placeholders})`).all(senderIds);
        const map = new Map(rows.map(r => {
          const u = JSON.parse(r.data);
          delete u.password;
          return [String(u._id), pickFields(u)];
        }));

        for (const doc of docs) {
          const sId = typeof doc.sender === 'object' && doc.sender !== null ? String(doc.sender._id) : String(doc.sender);
          if (map.has(sId)) {
            doc.sender = map.get(sId);
          }
        }
      }
    }
  }

  return docs;
}

// Query class supporting chaining
export class SQLiteQuery {
  constructor(model, filter = {}, single = false) {
    this._model = model;
    this._filter = { ...filter };
    this._single = single;
    this._selectFields = null;
    this._sortField = null;
    this._sortOrder = 1; // 1 asc, -1 desc
    this._limit = null;
    this._skip = 0;
    this._populates = [];
    this._isLean = false;
  }

  select(fields) {
    this._selectFields = fields;
    return this;
  }

  sort(sortOption) {
    if (typeof sortOption === 'string') {
      if (sortOption.startsWith('-')) {
        this._sortField = sortOption.substring(1);
        this._sortOrder = -1;
      } else {
        this._sortField = sortOption;
        this._sortOrder = 1;
      }
    } else if (typeof sortOption === 'object' && sortOption !== null) {
      const firstKey = Object.keys(sortOption)[0];
      if (firstKey) {
        this._sortField = firstKey;
        this._sortOrder = sortOption[firstKey] === -1 || sortOption[firstKey] === 'desc' ? -1 : 1;
      }
    }
    return this;
  }

  limit(limitVal) {
    this._limit = parseInt(limitVal, 10);
    return this;
  }

  skip(skipVal) {
    this._skip = parseInt(skipVal, 10) || 0;
    return this;
  }

  populate(pathStr, selectFields) {
    this._populates.push({ path: pathStr, select: selectFields });
    return this;
  }

  lean() {
    this._isLean = true;
    return this;
  }

  async exec() {
    const db = getDB();
    const table = this._model.tableName;

    // Fast indexed path for findById / findOne by id
    if (this._filter._id && typeof this._filter._id === 'string' && Object.keys(this._filter).length === 1) {
      const row = db.prepare(`SELECT data FROM ${table} WHERE id = ?`).get(this._filter._id);
      if (!row) return null;
      let docData = JSON.parse(row.data);

      if (this._model.discriminatorRole && docData.role !== this._model.discriminatorRole) {
        return null;
      }

      const doc = this._isLean ? docData : new SQLiteDocument(docData, this._model);
      if (this._populates.length > 0) {
        await populateDocs([doc], this._populates);
      }

      // Password select handling
      if (!this._selectFields || !this._selectFields.includes('+password')) {
        delete doc.password;
        if (doc._data) doc._hidePassword = true;
      }

      return doc;
    }

    // Fast path for email lookup
    if (table === 'users' && this._filter.email && typeof this._filter.email === 'string' && Object.keys(this._filter).length === 1) {
      const row = db.prepare(`SELECT data FROM users WHERE email = ?`).get(this._filter.email.toLowerCase());
      if (!row) return null;
      let docData = JSON.parse(row.data);

      if (this._model.discriminatorRole && docData.role !== this._model.discriminatorRole) {
        return null;
      }

      const doc = this._isLean ? docData : new SQLiteDocument(docData, this._model);
      if (this._populates.length > 0) {
        await populateDocs([doc], this._populates);
      }

      if (!this._selectFields || !this._selectFields.includes('+password')) {
        delete doc.password;
        if (doc._data) doc._hidePassword = true;
      }

      return doc;
    }

    // General table scan & match
    const rows = db.prepare(`SELECT data FROM ${table}`).all();
    let matches = [];

    for (const row of rows) {
      const docData = JSON.parse(row.data);

      // Check discriminator role if any
      if (this._model.discriminatorRole && docData.role !== this._model.discriminatorRole) {
        continue;
      }

      if (matchDocument(docData, this._filter)) {
        matches.push(docData);
        if (this._single && !this._sortField) {
          break;
        }
      }
    }

    // Sort if specified
    if (this._sortField) {
      matches.sort((a, b) => {
        let va = getNestedValue(a, this._sortField);
        let vb = getNestedValue(b, this._sortField);

        if (va === undefined || va === null) va = '';
        if (vb === undefined || vb === null) vb = '';

        if (typeof va === 'string' && typeof vb === 'string') {
          return this._sortOrder === 1 ? va.localeCompare(vb) : vb.localeCompare(va);
        }
        return this._sortOrder === 1 ? (va > vb ? 1 : va < vb ? -1 : 0) : (va < vb ? 1 : va > vb ? -1 : 0);
      });
    }

    // Pagination
    if (this._skip > 0) {
      matches = matches.slice(this._skip);
    }
    if (this._limit && this._limit > 0) {
      matches = matches.slice(0, this._limit);
    }

    // Return single or list
    if (this._single) {
      if (matches.length === 0) return null;
      const target = matches[0];
      const doc = this._isLean ? target : new SQLiteDocument(target, this._model);
      if (this._populates.length > 0) {
        await populateDocs([doc], this._populates);
      }
      if (!this._selectFields || !this._selectFields.includes('+password')) {
        delete doc.password;
        if (doc._data) doc._hidePassword = true;
      }
      return doc;
    }

    // List of docs
    const resultDocs = matches.map(m => (this._isLean ? m : new SQLiteDocument(m, this._model)));
    if (this._populates.length > 0) {
      await populateDocs(resultDocs, this._populates);
    }

    // Handle password field stripping by default
    if (!this._selectFields || !this._selectFields.includes('+password')) {
      for (const d of resultDocs) {
        delete d.password;
        if (d._data) d._hidePassword = true;
      }
    }

    return resultDocs;
  }

  // Thenable interface so await query works directly
  then(resolve, reject) {
    return this.exec().then(resolve, reject);
  }
}

// Model base class
export class SQLiteModel {
  constructor(name, tableName, discriminatorRole = null) {
    this.name = name;
    this.tableName = tableName;
    this.discriminatorRole = discriminatorRole;

    // Mimic mongoose collection for direct inserts (used in seed.js: User.collection.insertOne)
    this.collection = {
      insertOne: async (doc) => {
        const created = await this.create(doc);
        return { insertedId: created._id };
      }
    };
  }

  find(filter = {}) {
    return new SQLiteQuery(this, filter, false);
  }

  findOne(filter = {}) {
    return new SQLiteQuery(this, filter, true);
  }

  findById(id) {
    if (!id) return new SQLiteQuery(this, { _id: '__none__' }, true);
    const idStr = typeof id === 'object' && id._id ? String(id._id) : String(id);
    return new SQLiteQuery(this, { _id: idStr }, true);
  }

  async countDocuments(filter = {}) {
    const db = getDB();
    const rows = db.prepare(`SELECT data FROM ${this.tableName}`).all();
    let count = 0;
    for (const r of rows) {
      const docData = JSON.parse(r.data);
      if (this.discriminatorRole && docData.role !== this.discriminatorRole) continue;
      if (matchDocument(docData, filter)) count++;
    }
    return count;
  }

  async create(data) {
    if (Array.isArray(data)) {
      const createdList = [];
      for (const item of data) {
        createdList.push(await this.create(item));
      }
      return createdList;
    }

    const docData = { ...data };
    if (!docData._id) {
      docData._id = generateId();
    }
    if (this.discriminatorRole) {
      docData.role = this.discriminatorRole;
    }

    // Hash password if needed
    if (docData.password && !docData.password.startsWith('$2a$') && !docData.password.startsWith('$2b$')) {
      const salt = await bcrypt.genSalt(10);
      docData.password = await bcrypt.hash(docData.password, salt);
    }

    const doc = new SQLiteDocument(docData, this);
    await doc.save();
    return doc;
  }

  async findByIdAndUpdate(id, update, options = {}) {
    const doc = await this.findById(id);
    if (!doc) return null;

    const dataObj = doc._data;

    // Handle $set
    if (update.$set) {
      for (const [key, value] of Object.entries(update.$set)) {
        setNestedValue(dataObj, key, value);
      }
    }

    // Handle $inc
    if (update.$inc) {
      for (const [key, value] of Object.entries(update.$inc)) {
        const curr = Number(getNestedValue(dataObj, key) || 0);
        setNestedValue(dataObj, key, curr + Number(value));
      }
    }

    // Direct root updates
    for (const [key, value] of Object.entries(update)) {
      if (key.startsWith('$')) continue;
      setNestedValue(dataObj, key, value);
    }

    doc._setupProperties();
    await doc.save();
    if (this.tableName === 'users') {
      delete doc.password;
      doc._hidePassword = true;
    }
    return doc;
  }

  async updateMany(filter = {}, update = {}) {
    const docs = await this.find(filter);
    let modifiedCount = 0;
    for (const doc of docs) {
      const dataObj = doc._data;
      if (update.$set) {
        for (const [key, value] of Object.entries(update.$set)) {
          setNestedValue(dataObj, key, value);
        }
      }
      for (const [key, value] of Object.entries(update)) {
        if (key.startsWith('$')) continue;
        setNestedValue(dataObj, key, value);
      }
      doc._setupProperties();
      await doc.save();
      modifiedCount++;
    }
    return { acknowledged: true, modifiedCount };
  }

  async deleteMany(filter = {}) {
    const docs = await this.find(filter);
    let deletedCount = 0;
    for (const doc of docs) {
      await doc.deleteOne();
      deletedCount++;
    }
    return { acknowledged: true, deletedCount };
  }

  // Discriminator helper
  discriminator(name, schema) {
    return new SQLiteModel(name, this.tableName, name);
  }

  // Aggregate support (e.g. for pending certificates count in admin stats)
  async aggregate(pipeline = []) {
    const docs = await this.find({});
    // Handle pending certificates pipeline:
    // [ { $unwind: '$certificates' }, { $match: { 'certificates.isVerified': false } }, { $count: 'total' } ]
    let count = 0;
    for (const doc of docs) {
      if (Array.isArray(doc.certificates)) {
        for (const cert of doc.certificates) {
          if (!cert.isVerified) count++;
        }
      }
    }
    return [{ total: count }];
  }
}

// Table schema initialization
function initTables(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      phone TEXT UNIQUE,
      role TEXT,
      password TEXT,
      is_active INTEGER DEFAULT 1,
      is_verified INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT,
      data JSON
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      employer_id TEXT,
      title TEXT,
      category TEXT,
      job_type TEXT,
      status TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT,
      updated_at TEXT,
      data JSON
    );

    CREATE TABLE IF NOT EXISTS hirings (
      id TEXT PRIMARY KEY,
      employer_id TEXT,
      worker_id TEXT,
      job_id TEXT,
      status TEXT,
      created_at TEXT,
      updated_at TEXT,
      data JSON
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      reviewer_id TEXT,
      reviewee_id TEXT,
      job_id TEXT,
      rating REAL,
      created_at TEXT,
      updated_at TEXT,
      data JSON
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      recipient_id TEXT,
      type TEXT,
      is_read INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT,
      data JSON
    );

    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      job_id TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT,
      updated_at TEXT,
      data JSON
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      chat_id TEXT,
      sender_id TEXT,
      created_at TEXT,
      updated_at TEXT,
      data JSON
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      name TEXT,
      email TEXT,
      phone TEXT,
      subject TEXT,
      message TEXT,
      status TEXT DEFAULT 'unread',
      created_at TEXT,
      updated_at TEXT,
      data JSON
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
    CREATE INDEX IF NOT EXISTS idx_jobs_category ON jobs(category);
    CREATE INDEX IF NOT EXISTS idx_jobs_employer ON jobs(employer_id);
    CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
    CREATE INDEX IF NOT EXISTS idx_hirings_employer ON hirings(employer_id);
    CREATE INDEX IF NOT EXISTS idx_hirings_worker ON hirings(worker_id);
    CREATE INDEX IF NOT EXISTS idx_hirings_status ON hirings(status);
    CREATE INDEX IF NOT EXISTS idx_reviews_reviewee ON reviews(reviewee_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id);
    CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id);
    CREATE INDEX IF NOT EXISTS idx_contact_created ON contact_messages(created_at);
  `);
}

// Instantiate Models
export const User = new SQLiteModel('User', 'users');
export const Worker = new SQLiteModel('Worker', 'users', 'worker');
export const Employer = new SQLiteModel('Employer', 'users', 'employer');
export const Job = new SQLiteModel('Job', 'jobs');
export const Hiring = new SQLiteModel('Hiring', 'hirings');
export const Review = new SQLiteModel('Review', 'reviews');
export const Notification = new SQLiteModel('Notification', 'notifications');
export const Chat = new SQLiteModel('Chat', 'chats');
export const Message = new SQLiteModel('Message', 'messages');
export const ContactMessage = new SQLiteModel('ContactMessage', 'contact_messages');

export default {
  getDB,
  closeDB,
  connectDB,
  generateId,
  User,
  Worker,
  Employer,
  Job,
  Hiring,
  Review,
  Notification,
  Chat,
  Message,
  ContactMessage
};
