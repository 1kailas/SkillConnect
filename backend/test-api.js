/**
 * Automated end-to-end verification script for SkillConnect Kerala
 * Tests all core subsystems against the SQLite database.
 */

import User from './models/User.model.js';
import Worker from './models/Worker.model.js';
import Employer from './models/Employer.model.js';
import Job from './models/Job.model.js';
import Review from './models/Review.model.js';
import Hiring from './models/Hiring.model.js';
import { getDB } from './database/sqlite.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const runTests = async () => {
  console.log('🧪 Starting SkillConnect Verification Tests...\n');
  let passed = 0;
  let failed = 0;

  const assert = (condition, title) => {
    if (condition) {
      console.log(`  ✅ PASS: ${title}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${title}`);
      failed++;
    }
  };

  try {
    // 1. Verify SQLite Tables & Seeded Data
    const db = getDB();
    const userCount = db.prepare('SELECT count(*) as c FROM users').get().c;
    assert(userCount >= 8, `SQLite users count is ${userCount} (expected >= 8)`);

    const jobCount = db.prepare('SELECT count(*) as c FROM jobs').get().c;
    assert(jobCount >= 5, `SQLite jobs count is ${jobCount} (expected >= 5)`);

    const reviewCount = db.prepare('SELECT count(*) as c FROM reviews').get().c;
    assert(reviewCount >= 2, `SQLite reviews count is ${reviewCount} (expected >= 2)`);

    // 2. Test User Authentication Model methods
    const workerUser = await User.findOne({ email: 'kailas62827@gmail.com' }).select('+password');
    assert(workerUser !== null, 'Worker kailas62827@gmail.com found');
    const isPwMatch = await workerUser.matchPassword('password');
    assert(isPwMatch === true, 'Worker password comparison succeeded');

    const employerUser = await User.findOne({ email: '00kailas000@gmail.com' }).select('+password');
    assert(employerUser !== null, 'Employer 00kailas000@gmail.com found');
    assert(employerUser.role === 'employer', 'Employer role is employer');

    const adminUser = await User.findOne({ email: 'admin@skillconnect-test.com' }).select('+password');
    assert(adminUser !== null, 'Admin user found');
    assert(adminUser.role === 'admin', 'Admin role is admin');

    // 3. Test Worker queries & subdocument methods
    const workers = await Worker.find({});
    assert(workers.length >= 5, `Found ${workers.length} workers via Worker.find()`);
    const electrician = await Worker.findOne({ profession: 'Electrician' });
    assert(electrician !== null, 'Found Electrician via Worker.findOne()');
    assert(Array.isArray(electrician.skills) && electrician.skills.length > 0, 'Worker skills array populated');

    // 4. Test Job queries, population, and subdocuments
    const jobs = await Job.find({ status: 'open' }).populate('employer', 'name companyName avatar rating');
    assert(jobs.length >= 3, `Found ${jobs.length} open jobs with populated employer`);
    assert(jobs[0].employer && typeof jobs[0].employer === 'object', 'Employer was populated onto Job');

    const jobWithApps = await Job.findOne({ title: 'Complete Electrical Wiring for 3BHK Villa' });
    assert(jobWithApps !== null, 'Found job with applications');
    assert(jobWithApps.applicants.length >= 2, `Job has ${jobWithApps.applicants.length} applicants`);
    const firstApplicantId = jobWithApps.applicants[0]._id;
    const foundApp = jobWithApps.applicants.id(firstApplicantId);
    assert(foundApp !== null, 'job.applicants.id(subId) successfully retrieved applicant');

    // 4b. Test Hiring model and population
    const hirings = await Hiring.find({}).populate('worker', 'name profession').populate('employer', 'name companyName');
    assert(hirings.length >= 3, `Found ${hirings.length} hirings via Hiring.find()`);
    const activeHiring = await Hiring.findOne({ status: 'active', sharingEnabled: true });
    assert(activeHiring !== null && activeHiring.lastLocation && Array.isArray(activeHiring.trail), 'Active seeded hiring exposes sharing location and trail');
    assert(hirings[0].worker && typeof hirings[0].worker === 'object', 'Hiring worker reference was populated');

    // 5. Test Reviews & aggregation
    const workerReviews = await Review.find({ reviewee: workerUser._id });
    assert(workerReviews.length >= 1, `Found ${workerReviews.length} reviews for worker Kailas`);

    // 6. Test Admin stats pipeline
    const pendingCerts = await Worker.aggregate([
      { $unwind: '$certificates' },
      { $match: { 'certificates.isVerified': false } },
      { $count: 'total' }
    ]);
    assert(pendingCerts[0]?.total >= 1, `Worker.aggregate returned ${pendingCerts[0]?.total} pending certificates`);

    console.log(`\n======================================================`);
    console.log(`  🏁 Verification Summary: ${passed} Passed, ${failed} Failed`);
    console.log(`======================================================\n`);

    if (failed > 0) process.exit(1);
    process.exit(0);
  } catch (error) {
    console.error('Test run failed with error:', error);
    process.exit(1);
  }
};

runTests();
