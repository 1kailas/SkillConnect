/**
 * SkillConnect Kerala — SQLite Seed Script
 * 
 * Populates realistic demo data into SQLite database:
 * - Admin, Workers, Employers, Test Users
 * - Credentials matching README & Test Suite
 * - Kerala cities (Kochi, Trivandrum, Kozhikode, Kottayam, Thrissur, Alappuzha)
 * - Skills, Verified Certificates, Portfolios
 * - Jobs across diverse categories
 * - Applications, Reviews, Notifications, and Chat Messages
 * 
 * Usage: node seed.js
 */

import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { connectDB, closeDB, getDB } from './database/sqlite.js';
import User from './models/User.model.js';
import Worker from './models/Worker.model.js';
import Employer from './models/Employer.model.js';
import Job from './models/Job.model.js';
import Review from './models/Review.model.js';
import Notification from './models/Notification.model.js';
import Hiring from './models/Hiring.model.js';
import { Chat, Message } from './models/Chat.model.js';
import { certificateUploadDir } from './middleware/upload.middleware.js';

dotenv.config();

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SEED !== 'true') {
  console.error('Refusing to run seed/unseed in production unless ALLOW_SEED=true');
  process.exit(1);
}

const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
};

export const seed = async () => {
  try {
    await connectDB();
    const db = getDB();

    console.log('🌱 Clearing existing tables for a fresh seed...');
    db.exec(`
      DELETE FROM messages;
      DELETE FROM chats;
      DELETE FROM notifications;
      DELETE FROM hirings;
      DELETE FROM reviews;
      DELETE FROM jobs;
      DELETE FROM users;
    `);

    console.log('Creating Admin...');
    const adminPw = await hashPassword('Admin@1234');
    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@skillconnect-test.com',
      phone: '9000000001',
      password: adminPw,
      role: 'admin',
      isVerified: true,
      isActive: true,
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80'
    });


    fs.mkdirSync(certificateUploadDir, { recursive: true });
    const pngData = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const pdfData = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n', 'utf8');
    fs.writeFileSync(path.join(certificateUploadDir, 'seed-wireman.png'), pngData);
    fs.writeFileSync(path.join(certificateUploadDir, 'seed-pending.pdf'), pdfData);
    fs.writeFileSync(path.join(certificateUploadDir, 'seed-rejected.pdf'), pdfData);
    fs.writeFileSync(path.join(certificateUploadDir, 'seed-expired.png'), pngData);

    console.log('Creating Workers...');
    const workerPw = await hashPassword('password');
    const testPw = await hashPassword('Test@1234');

    // Kailas (Worker credential from README)
    const workerKailas = await Worker.create({
      name: 'Kailas N',
      email: 'kailas62827@gmail.com',
      phone: '9876543210',
      password: workerPw,
      role: 'worker',
      isVerified: true,
      isActive: true,
      profession: 'Electrician',
      skills: [
        { name: 'Residential Wiring', level: 'advanced', proofType: 'certificate', verified: true, yearsOfExperience: 6 },
        { name: 'Solar Inverter Setup', level: 'advanced', proofType: 'certificate', verified: true, yearsOfExperience: 4 },
        { name: 'Industrial Panel Board', level: 'intermediate', proofType: 'project', verified: false, yearsOfExperience: 3 }
      ],
      experience: 6,
      bio: 'Licensed Senior Electrician with 6+ years of expertise in full house wiring, smart switches, and solar power installations across Kottayam and Ernakulam.',
      location: {
        type: 'Point',
        coordinates: [76.5222, 9.5916],
        address: 'Kanjikuzhy',
        city: 'Kottayam',
        state: 'Kerala',
        pincode: '686004'
      },
      hourlyRate: 550,
      languages: ['Malayalam', 'English', 'Tamil'],
      availability: { status: 'available' },
      rating: { average: 4.9, count: 18 },
      completedJobs: 42,
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      certificates: [
        {
          title: 'Kerala State Electrical Inspectorate Wireman Permit',
          issuer: 'Kerala Electrical Inspectorate Department',
          issueDate: new Date('2020-04-10'),
          expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          certificateId: 'KEI-2020-9481',
          fileName: 'seed-wireman.png',
          originalName: 'wireman-license.png',
          status: 'verified',
          isVerified: true,
          submittedAt: new Date('2020-04-10'),
          verifiedAt: new Date(),
          history: [{ action: 'submitted', at: new Date('2020-04-10') }, { action: 'approved', at: new Date() }]
        },
        {
          title: 'Solar PV Installation Specialist Certification',
          issuer: 'ANERT Kerala',
          issueDate: new Date('2022-08-15'),
          certificateId: 'ANERT-SPV-4421',
          fileName: 'seed-pending.pdf',
          originalName: 'solar-certification.pdf',
          status: 'pending',
          isVerified: false,
          submittedAt: new Date(),
          history: [{ action: 'submitted', at: new Date() }]
        },
        {
          title: 'Industrial Panel Safety Certificate',
          issuer: 'National Safety Council',
          issueDate: new Date('2021-03-12'),
          certificateId: 'NSC-PANEL-118',
          fileName: 'seed-rejected.pdf',
          originalName: 'panel-safety.pdf',
          status: 'rejected',
          isVerified: false,
          reason: 'Document image is not legible',
          submittedAt: new Date('2023-01-10'),
          history: [{ action: 'submitted', at: new Date('2023-01-10') }, { action: 'rejected', at: new Date('2023-01-12'), reason: 'Document image is not legible' }]
        },
        {
          title: 'Lift Wiring Safety Authorization',
          issuer: 'Kerala Electrical Inspectorate Department',
          issueDate: new Date('2019-05-01'),
          expiryDate: new Date('2022-05-01'),
          certificateId: 'KEI-LIFT-2019-77',
          fileName: 'seed-expired.png',
          originalName: 'lift-authorization.png',
          status: 'verified',
          isVerified: true,
          submittedAt: new Date('2019-05-01'),
          verifiedAt: new Date('2019-05-08'),
          history: [{ action: 'submitted', at: new Date('2019-05-01') }, { action: 'approved', at: new Date('2019-05-08') }]
        }
      ],

      portfolio: [
        {
          title: 'Complete 4BHK Villa Smart Wiring',
          description: 'Automated touch panel controls, underground cable laying, and 5kW hybrid solar grid backup.',
          imageUrl: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=500&auto=format&fit=crop&q=80',
          projectDate: new Date('2024-02-10')
        }
      ]
    });

    // Anoop Krishnan (Worker)
    const workerAnoop = await Worker.create({
      name: 'Anoop Krishnan',
      email: 'anoop@skillconnect-test.com',
      phone: '9000000010',
      password: testPw,
      role: 'worker',
      isVerified: true,
      isActive: true,
      profession: 'Electrician',
      skills: [
        { name: 'Wiring', level: 'advanced', proofType: 'certificate', verified: true },
        { name: 'Panel Installation', level: 'intermediate', proofType: 'certificate', verified: true },
        { name: 'Solar Panel Setup', level: 'beginner' }
      ],
      experience: 5,
      bio: 'Certified electrician specializing in modern residential wiring, LED lighting, and commercial panel board installation.',
      location: {
        type: 'Point',
        coordinates: [76.2673, 9.9312],
        address: 'MG Road, Ernakulam',
        city: 'Kochi',
        state: 'Kerala',
        pincode: '682011'
      },
      hourlyRate: 600,
      languages: ['Malayalam', 'English', 'Hindi'],
      availability: { status: 'available' },
      rating: { average: 4.8, count: 14 },
      completedJobs: 29,
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80'
    });

    // Deepa Menon (Plumber)
    const workerDeepa = await Worker.create({
      name: 'Deepa Menon',
      email: 'deepa@skillconnect-test.com',
      phone: '9000000011',
      password: testPw,
      role: 'worker',
      isVerified: true,
      isActive: true,
      profession: 'Plumber',
      skills: [
        { name: 'Pipe Fitting', level: 'advanced', proofType: 'certificate', verified: true },
        { name: 'Water Heater Installation', level: 'advanced', proofType: 'certificate', verified: true },
        { name: 'Drainage Systems', level: 'intermediate' }
      ],
      experience: 8,
      bio: 'Master plumber with 8+ years experience in bathroom renovations, concealed piping, pressure pumps, and solar water heaters.',
      location: {
        type: 'Point',
        coordinates: [76.9366, 8.5241],
        address: 'Pattom',
        city: 'Trivandrum',
        state: 'Kerala',
        pincode: '695004'
      },
      hourlyRate: 500,
      languages: ['Malayalam', 'English'],
      availability: { status: 'available' },
      rating: { average: 4.9, count: 22 },
      completedJobs: 56,
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80'
    });

    // Vineeth Kumar (Carpenter)
    const workerVineeth = await Worker.create({
      name: 'Vineeth Kumar',
      email: 'vineeth@skillconnect-test.com',
      phone: '9000000012',
      password: testPw,
      role: 'worker',
      isVerified: true,
      isActive: true,
      profession: 'Carpenter',
      skills: [
        { name: 'Furniture Making', level: 'advanced', proofType: 'project', verified: true },
        { name: 'Interior Woodwork', level: 'advanced', proofType: 'project', verified: true },
        { name: 'Wood Carving', level: 'intermediate' }
      ],
      experience: 12,
      bio: 'Master carpenter specializing in solid teak wood furniture, modular kitchen cabinets, and traditional Kerala architectural woodwork.',
      location: {
        type: 'Point',
        coordinates: [75.7804, 11.2588],
        address: 'Mavoor Road',
        city: 'Kozhikode',
        state: 'Kerala',
        pincode: '673001'
      },
      hourlyRate: 700,
      languages: ['Malayalam', 'English'],
      availability: { status: 'available' },
      rating: { average: 4.7, count: 19 },
      completedJobs: 38,
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80'
    });

    // Sreejith Nair (Painter)
    const workerSreejith = await Worker.create({
      name: 'Sreejith Nair',
      email: 'sreejith@skillconnect-test.com',
      phone: '9000000013',
      password: testPw,
      role: 'worker',
      isVerified: true,
      isActive: true,
      profession: 'Painter',
      skills: [
        { name: 'Interior Painting', level: 'advanced', proofType: 'certificate', verified: true },
        { name: 'Exterior Weatherproof Coating', level: 'advanced' },
        { name: 'Texture & Stencil Design', level: 'intermediate' }
      ],
      experience: 7,
      bio: 'Asian Paints trained professional painter specialized in moisture-resistant exterior coatings and premium luxury interior finishes.',
      location: {
        type: 'Point',
        coordinates: [76.5222, 9.5916],
        address: 'Baker Junction',
        city: 'Kottayam',
        state: 'Kerala',
        pincode: '686001'
      },
      hourlyRate: 450,
      languages: ['Malayalam', 'Tamil'],
      availability: { status: 'available' },
      rating: { average: 4.8, count: 15 },
      completedJobs: 31,
      avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80'
    });

    // Rahul Raj (AC Technician)
    const workerRahul = await Worker.create({
      name: 'Rahul Raj',
      email: 'rahul@skillconnect-test.com',
      phone: '9000000014',
      password: testPw,
      role: 'worker',
      isVerified: true,
      isActive: true,
      profession: 'AC Technician',
      skills: [
        { name: 'Split AC Installation', level: 'advanced', proofType: 'certificate', verified: true },
        { name: 'Inverter AC Diagnostics', level: 'advanced' },
        { name: 'Refrigerant Gas Charging', level: 'advanced' }
      ],
      experience: 5,
      bio: 'Certified HVAC & refrigeration technician for Daikin, Voltas, and LG air conditioners. Quick emergency breakdown response.',
      location: {
        type: 'Point',
        coordinates: [76.2144, 10.5276],
        address: 'Round North',
        city: 'Thrissur',
        state: 'Kerala',
        pincode: '680001'
      },
      hourlyRate: 500,
      languages: ['Malayalam', 'English', 'Hindi'],
      availability: { status: 'available' },
      rating: { average: 4.85, count: 24 },
      completedJobs: 65,
      avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80'
    });

    console.log('Creating Employers...');
    // Kailas Employer (From README credentials: 00kailas000@gmail.com / password)
    const employerKailas = await Employer.create({
      name: 'Kailas Employer',
      email: '00kailas000@gmail.com',
      phone: '9847001122',
      password: workerPw,
      role: 'employer',
      isVerified: true,
      isActive: true,
      companyName: 'Travancore Homes & Living',
      companyType: 'company',
      description: 'Premium residential builder and renovation contractor delivering modern eco-friendly villas across Central Kerala.',
      website: 'https://travancorehomes.in',
      location: {
        type: 'Point',
        coordinates: [76.5222, 9.5916],
        address: 'MC Road',
        city: 'Kottayam',
        state: 'Kerala',
        pincode: '686002'
      },
      rating: { average: 4.9, count: 12 },
      jobsPosted: 4,
      avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80'
    });

    // Ravi Nambiar (Kerala Home Builders)
    const employerRavi = await Employer.create({
      name: 'Ravi Nambiar',
      email: 'ravi@skillconnect-test.com',
      phone: '9000000020',
      password: testPw,
      role: 'employer',
      isVerified: true,
      isActive: true,
      companyName: 'Kerala Home Builders Pvt Ltd',
      companyType: 'company',
      description: 'Award-winning construction and home renovation company in Kerala with 15+ years of trusted engineering excellence.',
      website: 'https://keralahomebuilders.com',
      location: {
        type: 'Point',
        coordinates: [76.9366, 8.5241],
        address: 'Technopark Phase 3',
        city: 'Trivandrum',
        state: 'Kerala',
        pincode: '695581'
      },
      rating: { average: 4.8, count: 16 },
      jobsPosted: 5,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
    });

    // Priya Varma (GreenBuild Solutions)
    const employerPriya = await Employer.create({
      name: 'Priya Varma',
      email: 'priya@skillconnect-test.com',
      phone: '9000000021',
      password: testPw,
      role: 'employer',
      isVerified: true,
      isActive: true,
      companyName: 'GreenBuild Solutions',
      companyType: 'contractor',
      description: 'Sustainable architecture, commercial interiors, and energy-efficient building engineering headquartered in Kochi.',
      website: 'https://greenbuildkerala.com',
      location: {
        type: 'Point',
        coordinates: [76.3534, 10.0159],
        address: 'Infopark Expressway',
        city: 'Kochi',
        state: 'Kerala',
        pincode: '682042'
      },
      rating: { average: 4.9, count: 10 },
      jobsPosted: 3,
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'
    });

    // Test User (from README: test@example.com / password123)
    const testUserPw = await hashPassword('password123');
    await User.create({
      name: 'Test Regular User',
      email: 'test@example.com',
      phone: '9895000001',
      password: testUserPw,
      role: 'worker',
      isVerified: true,
      isActive: true,
      profession: 'Painter',
      experience: 3,
      location: {
        type: 'Point',
        coordinates: [76.2673, 9.9312],
        address: 'Kaloor',
        city: 'Kochi',
        state: 'Kerala',
        pincode: '682017'
      },
      hourlyRate: 400
    });

    console.log('Creating Jobs...');
    const job1 = await Job.create({
      title: 'Complete Electrical Wiring for 3BHK Villa',
      description: 'Complete concealed electrical conduit wiring for a newly constructed 3BHK modern villa in Kazhakkoottam. Scope includes main distribution board, MCBs, inverter wiring, kitchen appliances points, and exterior landscape lighting.',
      employer: employerRavi._id,
      category: 'electrical',
      jobType: 'contract',
      location: {
        type: 'Point',
        coordinates: [76.9366, 8.5241],
        address: 'Kazhakkoottam Near Technopark',
        city: 'Trivandrum',
        state: 'Kerala',
        pincode: '695582'
      },
      salary: { type: 'fixed', amount: 48000, min: 45000, max: 55000, currency: 'INR' },
      skills: ['Wiring', 'Panel Installation', 'Inverter Setup'],
      requirements: { experience: 3, certifications: ['Wireman License'] },
      status: 'open',
      urgency: 'high',
      views: 142
    });

    const job2 = await Job.create({
      title: 'Commercial Restaurant Kitchen Plumbing Overhaul',
      description: 'Comprehensive plumbing installation for a fine dining restaurant at MG Road. Requires grease trap piping, heavy-duty drainage, high-flow water heater lines, and RO water purification plumbing.',
      employer: employerPriya._id,
      category: 'plumbing',
      jobType: 'contract',
      location: {
        type: 'Point',
        coordinates: [76.2673, 9.9312],
        address: 'MG Road',
        city: 'Kochi',
        state: 'Kerala',
        pincode: '682011'
      },
      salary: { type: 'fixed', amount: 35000, min: 30000, max: 40000, currency: 'INR' },
      skills: ['Pipe Fitting', 'Drainage Systems', 'Water Heater Installation'],
      requirements: { experience: 5 },
      status: 'in-progress',
      hiredWorker: workerDeepa._id,
      urgency: 'urgent',
      views: 98
    });

    const job3 = await Job.create({
      title: 'Custom Teakwood Furniture for Corporate Office',
      description: 'Seeking an expert master carpenter to construct custom conference tables, 12 executive desks, ergonomic storage credenzas, and decorative timber wall paneling using premium Nilambur teak wood.',
      employer: employerPriya._id,
      category: 'carpentry',
      jobType: 'contract',
      location: {
        type: 'Point',
        coordinates: [76.3534, 10.0159],
        address: 'Infopark Phase 2',
        city: 'Kochi',
        state: 'Kerala',
        pincode: '682042'
      },
      salary: { type: 'fixed', amount: 95000, min: 80000, max: 120000, currency: 'INR' },
      skills: ['Furniture Making', 'Interior Woodwork', 'Wood Carving'],
      requirements: { experience: 8 },
      status: 'open',
      urgency: 'medium',
      views: 215
    });

    const job4 = await Job.create({
      title: 'Monthly Facility Maintenance Electrician',
      description: 'Part-time ongoing maintenance contract for commercial IT office space. Regular weekly inspection of lighting circuits, UPS power lines, 3-phase generator synchronization, and emergency breakdown callouts.',
      employer: employerKailas._id,
      category: 'electrical',
      jobType: 'part-time',
      location: {
        type: 'Point',
        coordinates: [76.5222, 9.5916],
        address: 'Kanjikuzhy',
        city: 'Kottayam',
        state: 'Kerala',
        pincode: '686004'
      },
      salary: { type: 'hourly', amount: 650, min: 600, max: 700, currency: 'INR' },
      skills: ['Wiring', 'Panel Installation', 'UPS Backup'],
      requirements: { experience: 3 },
      status: 'open',
      urgency: 'medium',
      views: 74
    });

    const job5 = await Job.create({
      title: 'Premium Villa Interior & Weatherproof Painting',
      description: 'Full interior and exterior painting for a contemporary 3800 sq ft luxury villa. Weatherproof silicon exterior primer, elastomeric crack-bridging coating, and royal emulsion interior finishes.',
      employer: employerKailas._id,
      category: 'painting',
      jobType: 'contract',
      location: {
        type: 'Point',
        coordinates: [76.5222, 9.5916],
        address: 'Kumarakom Road',
        city: 'Kottayam',
        state: 'Kerala',
        pincode: '686005'
      },
      salary: { type: 'fixed', amount: 55000, min: 45000, max: 65000, currency: 'INR' },
      skills: ['Interior Painting', 'Exterior Painting', 'Texture & Stencil Design'],
      requirements: { experience: 4 },
      status: 'open',
      urgency: 'medium',
      views: 110
    });

    const job6 = await Job.create({
      title: 'Multi-Split AC System Installation for Medical Center',
      description: 'Installation of 8 inverter split air conditioners and copper piping ducting for a new specialty clinic in Thrissur. Nitrogen pressure testing and vacuuming required.',
      employer: employerRavi._id,
      category: 'other',
      jobType: 'temporary',
      location: {
        type: 'Point',
        coordinates: [76.2144, 10.5276],
        address: 'Swaraj Round North',
        city: 'Thrissur',
        state: 'Kerala',
        pincode: '680001'
      },
      salary: { type: 'fixed', amount: 32000, min: 28000, max: 36000, currency: 'INR' },
      skills: ['Split AC Installation', 'Inverter AC Diagnostics', 'Refrigerant Gas Charging'],
      requirements: { experience: 3 },
      status: 'open',
      urgency: 'high',
      views: 89
    });

    console.log('Creating Applications...');
    // Kailas applies to Job 1 and Job 4
    job1.applicants.push({
      worker: workerKailas._id,
      coverLetter: 'Licensed electrician with 6+ years experience in villa wiring. I have completed over 40 similar installations in Central Kerala adhering strictly to CEIG safety standards.',
      status: 'reviewed',
      appliedAt: new Date(Date.now() - 2 * 86400000)
    });
    // Anoop applies to Job 1
    job1.applicants.push({
      worker: workerAnoop._id,
      coverLetter: 'I have a valid wireman permit and 5 years field experience with conduit wiring and distribution panel setups.',
      status: 'pending',
      appliedAt: new Date(Date.now() - 1 * 86400000)
    });
    await job1.save();

    // Deepa hired for Job 2
    job2.applicants.push({
      worker: workerDeepa._id,
      coverLetter: 'Specialized in commercial plumbing installations and drainage solutions. Can complete all plumbing rough-ins and fixtures on schedule.',
      status: 'hired',
      appliedAt: new Date(Date.now() - 5 * 86400000)
    });
    await job2.save();

    // Vineeth applies for Job 3
    job3.applicants.push({
      worker: workerVineeth._id,
      coverLetter: 'Over 12 years of craftsmanship in solid teakwood and architectural office fittings. I have direct access to seasoned Nilambur teak and a team of 4 assistants.',
      status: 'shortlisted',
      appliedAt: new Date(Date.now() - 2 * 86400000)
    });
    await job3.save();

    // Sreejith applies for Job 5
    job5.applicants.push({
      worker: workerSreejith._id,
      coverLetter: 'Experienced with high-end villa weatherproofing and premium Asian Paints Royale textures. Happy to provide recent site samples in Kottayam.',
      status: 'pending',
      appliedAt: new Date(Date.now() - 1 * 86400000)
    });
    await job5.save();

    console.log('Creating Hirings...');
    const seedNow = new Date();
    const trail = Array.from({ length: 8 }, (_, index) => {
      const step = index / 7;
      return {
        lat: 9.9258 + (9.9288 - 9.9258) * step,
        lng: 76.2618 + (76.2648 - 76.2618) * step,
        at: new Date(seedNow.getTime() - (7 - index) * 45000).toISOString()
      };
    });

    await Hiring.create({
      employer: employerKailas._id,
      worker: workerKailas._id,
      source: 'direct',
      title: 'Live Electrical Maintenance Contract',
      description: 'Ongoing electrical maintenance and emergency repair work at the Kochi facility.',
      status: 'active',
      agreedAmount: 18000,
      startDate: new Date(seedNow.getTime() - 86400000).toISOString(),
      workLocation: {
        lat: 9.9312,
        lng: 76.2673,
        address: 'MG Road',
        city: 'Kochi'
      },
      sharingEnabled: true,
      lastLocation: {
        lat: 9.9288,
        lng: 76.2648,
        accuracy: 12,
        heading: 42,
        updatedAt: seedNow.toISOString()
      },
      trail,
      hiredAt: new Date(seedNow.getTime() - 86400000).toISOString(),
      respondedAt: new Date(seedNow.getTime() - 86400000).toISOString()
    });

    await Hiring.create({
      employer: employerKailas._id,
      worker: workerAnoop._id,
      source: 'direct',
      title: 'Backup Inverter Installation',
      description: 'Direct hire request for inverter and backup power installation.',
      status: 'pending',
      agreedAmount: 8500,
      workLocation: {
        lat: 9.9312,
        lng: 76.2673,
        address: 'MG Road',
        city: 'Kochi'
      },
      sharingEnabled: false,
      lastLocation: null,
      trail: []
    });

    await Hiring.create({
      employer: employerKailas._id,
      worker: workerDeepa._id,
      source: 'direct',
      title: 'Completed Villa Plumbing Upgrade',
      description: 'Bathroom and kitchen plumbing fixture replacement completed for a residential client.',
      status: 'completed',
      agreedAmount: 12000,
      sharingEnabled: false,
      lastLocation: null,
      trail: [],
      hiredAt: new Date(seedNow.getTime() - 20 * 86400000).toISOString(),
      respondedAt: new Date(seedNow.getTime() - 20 * 86400000).toISOString(),
      completedAt: new Date(seedNow.getTime() - 10 * 86400000).toISOString()
    });

    console.log('Creating Reviews...');
    await Review.create({
      reviewer: employerRavi._id,
      reviewee: workerDeepa._id,
      job: job2._id,
      rating: 5,
      categories: { quality: 5, punctuality: 5, communication: 5, professionalism: 5 },
      comment: 'Deepa did an exceptional job on our restaurant kitchen plumbing. Clean concealed pipework, zero leaks, and completed 2 days ahead of schedule. Highly recommended!'
    });

    await Review.create({
      reviewer: workerDeepa._id,
      reviewee: employerRavi._id,
      job: job2._id,
      rating: 5,
      categories: { quality: 5, punctuality: 5, communication: 5, professionalism: 5 },
      comment: 'Excellent contractor to collaborate with. Prompt stage payments, clear site coordination, and professional project management.'
    });

    await Review.create({
      reviewer: employerPriya._id,
      reviewee: workerKailas._id,
      job: job4._id,
      rating: 5,
      categories: { quality: 5, punctuality: 5, communication: 4, professionalism: 5 },
      comment: 'Kailas is a master electrician. Diagnosed an elusive phase imbalance in our facility within 30 minutes. Extremely reliable and polite.'
    });

    console.log('Creating Notifications...');
    await Notification.create({
      recipient: workerKailas._id,
      type: 'job_application',
      title: 'Application Under Review',
      message: `Your application for "${job1.title}" has been reviewed by Kerala Home Builders Pvt Ltd.`,
      link: `/jobs/${job1._id}`
    });

    await Notification.create({
      recipient: workerDeepa._id,
      type: 'job_hired',
      title: 'Congratulations, You Are Hired!',
      message: `You have been selected for "${job2.title}". Check your dashboard for contract milestones.`,
      link: `/dashboard/worker/applications`
    });

    await Notification.create({
      recipient: employerKailas._id,
      type: 'job_application',
      title: 'New Applicant Received',
      message: `A skilled worker applied for "${job5.title}".`,
      link: `/dashboard/employer/jobs`
    });

    console.log('Creating Chat conversation & messages...');
    const chat = await Chat.create({
      participants: [employerRavi._id, workerDeepa._id],
      job: job2._id,
      lastMessage: {
        text: 'The piping materials arrived at the site. We can start the pressure test tomorrow morning.',
        sender: workerDeepa._id,
        timestamp: new Date()
      }
    });

    await Message.create({
      chat: chat._id,
      sender: employerRavi._id,
      text: 'Hi Deepa, welcome to the project! Please review the site architectural drawing attached.'
    });

    await Message.create({
      chat: chat._id,
      sender: workerDeepa._id,
      text: 'Thank you Ravi! The drawings look great. The piping materials arrived at the site. We can start the pressure test tomorrow morning.'
    });

    console.log('\n======================================================');
    console.log('  🎉 SKILLCONNECT KERALA SQLITE DATABASE SEEDED!');
    console.log('======================================================');
    console.log('\n🔑 Quick Login Credentials (All verified & active):\n');
    console.log('  👑 Admin:');
    console.log('     Email:    admin@skillconnect-test.com');
    console.log('     Password: Admin@1234');
    console.log('\n  👷 Worker (from README):');
    console.log('     Email:    kailas62827@gmail.com');
    console.log('     Password: password');
    console.log('\n  🏢 Employer (from README):');
    console.log('     Email:    00kailas000@gmail.com');
    console.log('     Password: password');
    console.log('\n  🧪 Test User (from README):');
    console.log('     Email:    test@example.com');
    console.log('     Password: password123');
    console.log('\n  👷 Other Test Workers (Password: Test@1234):');
    console.log('     anoop@skillconnect-test.com   (Electrician, Kochi)');
    console.log('     deepa@skillconnect-test.com   (Plumber, Trivandrum)');
    console.log('     vineeth@skillconnect-test.com (Carpenter, Kozhikode)');
    console.log('     sreejith@skillconnect-test.com(Painter, Kottayam)');
    console.log('     rahul@skillconnect-test.com   (AC Tech, Thrissur)');
    console.log('\n  🏢 Other Test Employers (Password: Test@1234):');
    console.log('     ravi@skillconnect-test.com    (Kerala Home Builders, Trivandrum)');
    console.log('     priya@skillconnect-test.com   (GreenBuild Solutions, Kochi)');
    console.log('\n======================================================\n');

    closeDB();
    return true;
  } catch (error) {
    console.error('❌ Error seeding SQLite database:', error);
    closeDB();
    process.exit(1);
  }
};

// Auto-run if executed directly
if (process.argv[1]?.endsWith('seed.js')) {
  seed().then(() => process.exit(0));
}
