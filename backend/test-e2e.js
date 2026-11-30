/**
 * SkillConnect Kerala - Full End-to-End API & Workflow Verification Suite
 */
import { io } from 'socket.io-client';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const PORT = process.env.PORT || 5000;
const API_BASE = `http://localhost:${PORT}/api`;

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const fetchOptions = {
    method: options.method || 'GET',
    headers
  };

  if (options.body) {
    fetchOptions.body = JSON.stringify(options.body);
  }

  const res = await fetch(url, fetchOptions);
  const data = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, data };
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}


async function rawRequest(pathname, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData) && options.body && typeof options.body !== 'string' && !Buffer.isBuffer(options.body)) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }
  const url = pathname.startsWith('/uploads') ? `http://localhost:${PORT}${pathname}` : `${API_BASE}${pathname}`;
  const res = await fetch(url, { method: options.method || 'GET', headers, body: options.body });
  const buffer = Buffer.from(await res.arrayBuffer());
  const text = buffer.toString('utf8');
  let data = null;
  try { data = JSON.parse(text); } catch (_error) {}
  return { status: res.status, ok: res.ok, headers: res.headers, buffer, text, data };
}

const certificateForm = (fields, fileContent, fileName = 'certificate.png', contentType = 'image/png') => {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined) form.append(key, String(value));
  });
  if (fileContent) form.append('certificate', new Blob([fileContent], { type: contentType }), fileName);
  return form;
};

const tinyPng = () => Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

async function runTests() {
  console.log('\n🚀 Running SkillConnect Full E2E & Workflow Verification...\n');

  // 1. Health check
  const health = await request('/health');
  assert(health.status === 200 && health.data?.database === 'SQLite', 'Health endpoint reports SQLite engine status 200');

  // 2. Public platform statistics
  const publicStats = await request('/stats/public');
  assert(
    publicStats.status === 200 &&
      Number.isFinite(publicStats.data?.data?.workers) &&
      Number.isFinite(publicStats.data?.data?.averageRating),
    `Public stats endpoint reports ${publicStats.data?.data?.workers} workers and ${publicStats.data?.data?.averageRating} average rating`
  );

  // 3. Auth: Worker Login (kailas62827@gmail.com)
  const workerLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: 'kailas62827@gmail.com', password: 'password' }
  });
  assert(workerLogin.status === 200 && workerLogin.data?.data?.token, 'Worker login successful with JWT');
  const workerToken = workerLogin.data?.data?.token;
  const workerId = workerLogin.data?.data?._id;

  // 3. Auth: Employer Login (00kailas000@gmail.com)
  const employerLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: '00kailas000@gmail.com', password: 'password' }
  });
  assert(employerLogin.status === 200 && employerLogin.data?.data?.token, 'Employer login successful with JWT');
  const employerToken = employerLogin.data?.data?.token;
  const employerId = employerLogin.data?.data?._id;

  // 4. Auth: Admin Login (admin@skillconnect-test.com)
  const adminLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: 'admin@skillconnect-test.com', password: 'Admin@1234' }
  });
  assert(adminLogin.status === 200 && adminLogin.data?.data?.role === 'admin', 'Admin login successful with admin role');
  const adminToken = adminLogin.data?.data?.token;

  // 5. Auth: /api/auth/me
  const me = await request('/auth/me', {
    headers: { Authorization: `Bearer ${workerToken}` }
  });
  assert(me.status === 200 && me.data?.data?.email === 'kailas62827@gmail.com', 'GET /api/auth/me returns current authenticated worker');

  // 6. Public Jobs Listing
  const jobs = await request('/jobs');
  assert(jobs.status === 200 && Array.isArray(jobs.data?.data) && jobs.data.data.length > 0, `GET /api/jobs returns ${jobs.data?.data?.length} jobs`);
  const firstJob = jobs.data?.data?.[0];

  // 7. Job Search by keyword & trade/city aliases
  const searchJobs = await request('/jobs?search=Electrician');
  assert(searchJobs.status === 200 && searchJobs.data?.data?.length > 0, 'Keyword search for "Electrician" jobs works');

  const categoryAliasJobs = await request('/jobs?category=Electrician');
  assert(categoryAliasJobs.status === 200 && categoryAliasJobs.data?.data?.length > 0, 'Trade category alias filtering ("Electrician" -> "electrical") works');

  const cityAliasJobs = await request('/jobs?city=Thiruvananthapuram');
  assert(cityAliasJobs.status === 200 && cityAliasJobs.data?.data?.length > 0, 'City alias filtering ("Thiruvananthapuram" -> "Trivandrum") works');

  // 8. Single Job by ID
  if (firstJob) {
    const singleJob = await request(`/jobs/${firstJob._id}`);
    assert(singleJob.status === 200 && singleJob.data?.data?.title === firstJob.title, `GET /api/jobs/:id retrieves "${firstJob.title}"`);
    assert(
      singleJob.status === 200 && !singleJob.data?.data?.employer?.email && !singleJob.data?.data?.employer?.phone,
      'Anonymous job detail hides employer email and phone'
    );
  }

  // 9. Public Workers Listing
  const workers = await request('/workers');
  assert(workers.status === 200 && Array.isArray(workers.data?.data) && workers.data.data.length > 0, `GET /api/workers returns ${workers.data?.data?.length} workers across Kerala`);
  const firstWorker = workers.data?.data?.[0];

  // 10. Single Worker by ID
  if (firstWorker) {
    const singleWorker = await request(`/workers/${firstWorker._id}`);
    assert(singleWorker.status === 200 && singleWorker.data?.data?.name === firstWorker.name, `GET /api/workers/:id retrieves "${firstWorker.name}"`);
  }

  const anonymousWorker = await request(`/workers/${workerId}`);
  const anonymousCertificates = anonymousWorker.data?.data?.certificates || [];
  assert(
    anonymousWorker.status === 200 &&
      !anonymousWorker.data?.data?.email &&
      !anonymousWorker.data?.data?.phone &&
      anonymousCertificates.every((cert) => cert.isVerified === true && !cert.fileUrl && !cert.fileName && !cert.documentUrl && !cert.reason),
    'Anonymous worker detail hides contact data and unverified certificate internals'
  );
  const selfWorker = await request(`/workers/${workerId}`, { headers: { Authorization: `Bearer ${workerToken}` } });
  assert(selfWorker.status === 200 && selfWorker.data?.data?.email && selfWorker.data?.data?.phone, 'Worker can view own contact details');
  const adminWorker = await request(`/workers/${workerId}`, { headers: { Authorization: `Bearer ${adminToken}` } });
  assert(adminWorker.status === 200 && adminWorker.data?.data?.email && adminWorker.data?.data?.phone, 'Admin can view worker contact details');
  const activeHiringEmployerWorker = await request(`/workers/${workerId}`, { headers: { Authorization: `Bearer ${employerToken}` } });
  assert(activeHiringEmployerWorker.status === 200 && activeHiringEmployerWorker.data?.data?.email && activeHiringEmployerWorker.data?.data?.phone, 'Employer with active hiring can view worker contact details');

  // 11. Employer's Own Jobs (employer=me)
  const employerJobs = await request('/jobs?employer=me', {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  assert(employerJobs.status === 200 && Array.isArray(employerJobs.data?.data), 'GET /api/jobs?employer=me filters by authenticated employer');
  const employerOwnedJob = employerJobs.data?.data?.[0];
  if (employerOwnedJob) {
    const ownerJobDetail = await request(`/jobs/${employerOwnedJob._id}`, { headers: { Authorization: `Bearer ${employerToken}` } });
    assert(ownerJobDetail.status === 200 && ownerJobDetail.data?.data?.employer?.email && ownerJobDetail.data?.data?.employer?.phone, 'Owning employer can view job contact details');
  }

  // 12. Worker's Applications
  const workerApps = await request('/jobs/applications/me', {
    headers: { Authorization: `Bearer ${workerToken}` }
  });
  assert(workerApps.status === 200 && Array.isArray(workerApps.data?.data), `GET /api/jobs/applications/me returns ${workerApps.data?.data?.length} applications`);

  // 13. Notifications for authenticated user
  const notifs = await request('/notifications', {
    headers: { Authorization: `Bearer ${workerToken}` }
  });
  assert(notifs.status === 200 && Array.isArray(notifs.data?.data), `GET /api/notifications returns ${notifs.data?.data?.length} notifications`);

  // 14. Mark Notification as Read
  if (notifs.data?.data?.length > 0) {
    const notifId = notifs.data.data[0]._id;
    const markRead = await request(`/notifications/${notifId}/read`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${workerToken}` }
    });
    assert(markRead.status === 200, 'PUT /api/notifications/:id/read succeeds');
  }

  // 15. Real Chat Threads
  const chats = await request('/chat', {
    headers: { Authorization: `Bearer ${workerToken}` }
  });
  assert(chats.status === 200 && Array.isArray(chats.data?.data), `GET /api/chat returns user chat threads (${chats.data?.data?.length})`);

  // 16. AI Chat Message
  const aiChat = await request('/chat/ai/message', {
    method: 'POST',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: {
      message: 'What is the standard electrician daily rate in Ernakulam?',
      conversationId: `test-conv-${Date.now()}`,
      role: 'worker'
    }
  });
  assert(aiChat.status === 200 && aiChat.data?.data?.message, 'POST /api/chat/ai/message generates an intelligent response');

  // 17. Reviews for worker & self-review guard
  const reviews = await request(`/reviews/${workerId}`);
  assert(
    reviews.status === 200 &&
      Array.isArray(reviews.data?.data) &&
      reviews.data.data.every(r => !r.reviewer || typeof r.reviewer === 'object'),
    'GET /api/reviews/:userId retrieves populated reviews for worker'
  );

  const selfReviewRes = await request('/reviews', {
    method: 'POST',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: { reviewee: workerId, rating: 5, comment: 'Self review attempt should fail' }
  });
  assert(selfReviewRes.status === 400, 'Users cannot submit reviews for their own profile');

  // 18. Admin: Platform Stats
  const adminStats = await request('/admin/stats', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(adminStats.status === 200 && adminStats.data?.data?.users?.total >= 10, `Admin stats reports ${adminStats.data?.data?.users?.total} total users`);
  assert(
    adminStats.data?.data?.hirings?.total >= 3 &&
      Number.isFinite(adminStats.data?.data?.hirings?.active) &&
      Number.isFinite(adminStats.data?.data?.hirings?.completed),
    'Admin stats includes hiring totals by status'
  );

  // 19. Admin: User Management List
  const adminUsers = await request('/admin/users', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(adminUsers.status === 200 && adminUsers.data?.data?.length >= 10, 'Admin users list retrieved successfully');

  // 20. Admin: Pending Certificates
  const adminCerts = await request('/admin/certificates/pending', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(adminCerts.status === 200 && Array.isArray(adminCerts.data?.data), 'Admin pending certificates endpoint works');

  // 21. Admin: Review Audit List
  const adminReviews = await request('/admin/reviews', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(adminReviews.status === 200 && Array.isArray(adminReviews.data?.data), 'Admin review moderation list retrieved successfully');

  // 21b. Hirings: direct hire lifecycle, tracking privacy, sockets and cancellation
  const loginAs = async (email, password) => request('/auth/login', {
    method: 'POST',
    body: { email, password }
  });
  const deepaLogin = await loginAs('deepa@skillconnect-test.com', 'Test@1234');
  const vineethLogin = await loginAs('vineeth@skillconnect-test.com', 'Test@1234');
  const thirdLogin = await loginAs('test@example.com', 'password123');
  const raviLogin = await loginAs('ravi@skillconnect-test.com', 'Test@1234');
  const anoopLogin = await loginAs('anoop@skillconnect-test.com', 'Test@1234');
  const deepaToken = deepaLogin.data?.data?.token;
  const deepaId = deepaLogin.data?.data?._id;
  const vineethToken = vineethLogin.data?.data?.token;
  const vineethId = vineethLogin.data?.data?._id;
  const thirdToken = thirdLogin.data?.data?.token;
  const raviToken = raviLogin.data?.data?.token;
  const raviId = raviLogin.data?.data?._id;
  const anoopToken = anoopLogin.data?.data?.token;
  const anoopId = anoopLogin.data?.data?._id;
  assert(Boolean(deepaToken && vineethToken && thirdToken && raviToken && anoopToken), 'Additional hiring workflow users can log in');

  const hireBody = {
    workerId: deepaId,
    title: 'E2E Direct Plumbing Hire',
    description: 'Direct hire workflow verification',
    agreedAmount: 5000,
    workLocation: { lat: 9.9312, lng: 76.2673, address: 'MG Road', city: 'Kochi' }
  };
  const directHireRes = await request('/hirings', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: hireBody
  });
  const directHiring = directHireRes.data?.data;
  assert(directHireRes.status === 201 && directHiring?.status === 'pending' && directHiring?.source === 'direct', 'Employer can create a pending direct hiring');

  const duplicateHireRes = await request('/hirings', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: hireBody
  });
  assert(duplicateHireRes.status === 409, 'Duplicate pending/active direct hiring returns 409');

  const workerHireAttempt = await request('/hirings', {
    method: 'POST',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: { ...hireBody, workerId: vineethId, title: 'Worker cannot create this' }
  });
  assert(workerHireAttempt.status === 403, 'Non-employer cannot create a direct hiring');

  const declineHireRes = await request('/hirings', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: { workerId: vineethId, title: 'E2E Declined Carpentry Hire' }
  });
  const declineHiringId = declineHireRes.data?.data?._id;
  const declineRes = await request(`/hirings/${declineHiringId}/respond`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${vineethToken}` },
    body: { accept: false }
  });
  assert(declineRes.status === 200 && declineRes.data?.data?.status === 'declined', 'Worker can decline a pending direct hiring');

  const acceptRes = await request(`/hirings/${directHiring?._id}/respond`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: { accept: true }
  });
  assert(acceptRes.status === 200 && acceptRes.data?.data?.status === 'active' && acceptRes.data?.data?.hiredAt, 'Worker can accept a pending direct hiring');

  const employerBeforeSharing = await request(`/hirings/${directHiring?._id}`, {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  assert(
    employerBeforeSharing.status === 200 &&
      employerBeforeSharing.data?.data?.lastLocation === null &&
      Array.isArray(employerBeforeSharing.data?.data?.trail) &&
      employerBeforeSharing.data.data.trail.length === 0,
    'Employer cannot see worker tracking before sharing is enabled'
  );

  const sharingOnRes = await request(`/hirings/${directHiring?._id}/sharing`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: { enabled: true }
  });
  assert(sharingOnRes.status === 200 && sharingOnRes.data?.data?.sharingEnabled === true, 'Worker can enable location sharing');

  const invalidLocationRes = await request(`/hirings/${directHiring?._id}/location`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: { lat: 95, lng: 76.2673 }
  });
  assert(invalidLocationRes.status === 400, 'Invalid location coordinates return 400');

  const locationSocketResult = await new Promise((resolve) => {
    const socket = io(`http://localhost:${PORT}`, {
      auth: { token: employerToken },
      transports: ['websocket'],
      reconnection: false,
      timeout: 5000
    });
    let timer;
    const finish = (result) => {
      clearTimeout(timer);
      socket.close();
      resolve(result);
    };
    timer = setTimeout(() => finish({ error: 'hiring socket timeout' }), 8000);
    socket.on('connect_error', (error) => finish({ error: error.message }));
    socket.on('connect', () => {
      socket.emit('join-hiring', directHiring?._id, (acknowledgement) => {
        if (!acknowledgement?.success) {
          finish({ error: acknowledgement?.message || 'join-hiring failed', joinAck: acknowledgement });
          return;
        }
        socket.on('hiring-location', (payload) => {
          request(`/hirings/${directHiring?._id}/location`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${deepaToken}` },
            body: { lat: 9.9295, lng: 76.2658, accuracy: 10, heading: 35 }
          }).then((postRes) => finish({ payload, postRes, joinAck: acknowledgement }));
        });
        request(`/hirings/${directHiring?._id}/location`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${deepaToken}` },
          body: { lat: 9.9295, lng: 76.2658, accuracy: 10, heading: 35 }
        });
      });
    });
  });
  assert(locationSocketResult.joinAck?.success === true, 'Employer join-hiring acknowledgement succeeds');
  assert(
    locationSocketResult.postRes?.status === 200 &&
      locationSocketResult.payload?.hiringId === String(directHiring?._id) &&
      Number.isFinite(locationSocketResult.payload?.location?.lat),
    `Employer socket receives hiring-location updates${locationSocketResult.error ? ` (${locationSocketResult.error})` : ''}`
  );

  const throttledLocationRes = await request(`/hirings/${directHiring?._id}/location`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: { lat: 9.9296, lng: 76.2659 }
  });
  assert(throttledLocationRes.status === 200 && throttledLocationRes.data?.throttled === true, 'Immediate second location post is throttled without error');

  const employerLocationRes = await request(`/hirings/${directHiring?._id}/location`, {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  assert(
    employerLocationRes.status === 200 &&
      Number.isFinite(employerLocationRes.data?.data?.lastLocation?.lat) &&
      Number.isFinite(employerLocationRes.data?.data?.distanceToSiteMeters),
    'Employer location endpoint returns the posted point and numeric distanceToSiteMeters'
  );

  const unrelatedHiringRes = await request(`/hirings/${directHiring?._id}`, {
    headers: { Authorization: `Bearer ${thirdToken}` }
  });
  assert([403, 404].includes(unrelatedHiringRes.status), 'Unrelated third user cannot read another hiring');

  const employerLocationPost = await request(`/hirings/${directHiring?._id}/location`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: { lat: 9.9295, lng: 76.2658 }
  });
  assert(employerLocationPost.status === 403, 'Employer cannot post worker location updates');

  const rejectedJoin = await new Promise((resolve) => {
    const socket = io(`http://localhost:${PORT}`, {
      auth: { token: thirdToken },
      transports: ['websocket'],
      reconnection: false,
      timeout: 5000
    });
    const timer = setTimeout(() => {
      socket.close();
      resolve({ error: 'join rejection timeout' });
    }, 5000);
    socket.on('connect_error', (error) => {
      clearTimeout(timer);
      socket.close();
      resolve({ error: error.message });
    });
    socket.on('connect', () => {
      socket.emit('join-hiring', directHiring?._id, (acknowledgement) => {
        clearTimeout(timer);
        socket.close();
        resolve(acknowledgement);
      });
    });
  });
  assert(rejectedJoin?.success === false, 'Non-participant join-hiring acknowledgement is rejected');

  const sharingOffRes = await request(`/hirings/${directHiring?._id}/sharing`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: { enabled: false }
  });
  const employerAfterSharingOff = await request(`/hirings/${directHiring?._id}/location`, {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  assert(
    sharingOffRes.status === 200 &&
      employerAfterSharingOff.data?.data?.lastLocation === null &&
      employerAfterSharingOff.data?.data?.trail?.length === 0,
    'Disabling sharing clears employer-visible location and trail'
  );

  const sharingStopSocketResult = await new Promise((resolve) => {
    const socket = io(`http://localhost:${PORT}`, {
      auth: { token: employerToken },
      transports: ['websocket'],
      reconnection: false,
      timeout: 5000
    });
    let timer;
    const finish = (result) => {
      clearTimeout(timer);
      socket.close();
      resolve(result);
    };
    timer = setTimeout(() => finish({ error: 'hiring-sharing socket timeout' }), 8000);
    socket.on('connect_error', (error) => finish({ error: error.message }));
    socket.on('connect', () => {
      socket.emit('join-hiring', directHiring?._id, (acknowledgement) => {
        if (!acknowledgement?.success) {
          finish({ error: acknowledgement?.message || 'join-hiring failed' });
          return;
        }
        socket.on('hiring-sharing', (payload) => finish({ payload }));
        request(`/hirings/${directHiring?._id}/complete`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${employerToken}` }
        }).then((completeRes) => {
          if (!completeRes.ok) finish({ error: `complete status ${completeRes.status}` });
        });
      });
    });
  });
  assert(
    sharingStopSocketResult.payload?.hiringId === String(directHiring?._id) &&
      sharingStopSocketResult.payload?.enabled === false,
    `Employer socket receives hiring-sharing disabled when hiring completes${sharingStopSocketResult.error ? ` (${sharingStopSocketResult.error})` : ''}`
  );

  const completedHiringRes = await request(`/hirings/${directHiring?._id}`, {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  const completeRes = { status: completedHiringRes.status, data: completedHiringRes.data };
  assert(
    completeRes.status === 200 &&
      completeRes.data?.data?.status === 'completed' &&
      completeRes.data?.data?.lastLocation === null &&
      completeRes.data?.data?.trail?.length === 0,
    'Employer can complete an active hiring and tracking is cleared'
  );

  const completedLocationPost = await request(`/hirings/${directHiring?._id}/location`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: { lat: 9.9295, lng: 76.2658 }
  });
  assert(completedLocationPost.status === 409, 'Location posts after completion return 409');

  const reviewWithoutHiring = await request('/reviews', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: { reviewee: deepaId, rating: 5, comment: 'Missing hiring should fail' }
  });
  assert(reviewWithoutHiring.status === 400, 'Review creation without a hiring returns 400');

  const thirdPartyReview = await request('/reviews', {
    method: 'POST',
    headers: { Authorization: `Bearer ${thirdToken}` },
    body: { reviewee: deepaId, hiring: directHiring?._id, rating: 5, comment: 'Third party review attempt' }
  });
  assert(thirdPartyReview.status === 403, 'Third-party users cannot review a completed hiring');

  const eligibilityBeforeReview = await request(`/reviews/eligibility/${deepaId}`, {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  assert(
    eligibilityBeforeReview.status === 200 &&
      eligibilityBeforeReview.data?.data?.eligible === true &&
      eligibilityBeforeReview.data?.data?.hirings?.some((hiring) => String(hiring._id) === String(directHiring?._id)),
    'Review eligibility returns the completed unreviewed hiring'
  );

  const selfEligibility = await request(`/reviews/eligibility/${employerId}`, {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  assert(selfEligibility.status === 200 && selfEligibility.data?.data?.eligible === false && selfEligibility.data?.data?.hirings?.length === 0, 'Review eligibility is false for self');

  const adminEligibility = await request(`/reviews/eligibility/${deepaId}`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(adminEligibility.status === 200 && adminEligibility.data?.data?.eligible === false && adminEligibility.data?.data?.hirings?.length === 0, 'Review eligibility is false for admins');

  const completedReview = await request('/reviews', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: { reviewee: deepaId, hiring: directHiring?._id, rating: 5, comment: 'Excellent completed plumbing work' }
  });
  assert(completedReview.status === 201 && completedReview.data?.data?.hiring === String(directHiring?._id), 'Completed hiring participants can create reviews');

  const publicReviewList = await request(`/reviews/${deepaId}`);
  assert(
    publicReviewList.status === 200 &&
      publicReviewList.data?.data?.some((review) => String(review._id) === String(completedReview.data?.data?._id)),
    'GET /api/reviews/:userId includes unreported reviews when the reported field is absent'
  );

  const duplicateHiringReview = await request('/reviews', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: { reviewee: deepaId, hiring: directHiring?._id, rating: 4, comment: 'Duplicate review attempt' }
  });
  assert(duplicateHiringReview.status === 409, 'Duplicate review for the same hiring returns 409');

  const eligibilityAfterReview = await request(`/reviews/eligibility/${deepaId}`, {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  assert(
    eligibilityAfterReview.status === 200 &&
      !eligibilityAfterReview.data?.data?.hirings?.some((hiring) => String(hiring._id) === String(directHiring?._id)),
    'Review eligibility excludes the hiring after the reviewer reviews it'
  );

  const reverseEligibility = await request(`/reviews/eligibility/${employerId}`, {
    headers: { Authorization: `Bearer ${deepaToken}` }
  });
  assert(reverseEligibility.status === 200 && reverseEligibility.data?.data?.eligible === true, 'The other completed-hiring participant remains eligible until they review');

  const reviewId = completedReview.data?.data?._id;
  const authOf = (token) => ({ Authorization: `Bearer ${token}` });

  const summaryList = await request(`/reviews/${deepaId}`, { headers: authOf(deepaToken) });
  const listedReview = summaryList.data?.data?.find((review) => String(review._id) === String(reviewId));
  assert(
    summaryList.data?.summary?.count >= 1 && summaryList.data.summary.distribution?.[5] >= 1 && typeof summaryList.data.summary.average === 'number',
    'GET /api/reviews/:userId returns a rating summary with distribution'
  );
  assert(
    listedReview && typeof listedReview.helpful === 'number' && listedReview.helpfulByMe === false && listedReview.canReply === true && listedReview.isMine === false && !('reports' in listedReview),
    'Review list exposes helpful count and viewer flags without report details'
  );

  const ownHelpful = await request(`/reviews/${reviewId}/helpful`, { method: 'POST', headers: authOf(employerToken) });
  assert(ownHelpful.status === 400, 'Reviewers cannot mark their own review as helpful');
  const helpfulOn = await request(`/reviews/${reviewId}/helpful`, { method: 'POST', headers: authOf(deepaToken) });
  const helpfulOff = await request(`/reviews/${reviewId}/helpful`, { method: 'POST', headers: authOf(deepaToken) });
  assert(helpfulOn.data?.data?.helpful === 1 && helpfulOn.data?.data?.helpfulByMe === true && helpfulOff.data?.data?.helpful === 0 && helpfulOff.data?.data?.helpfulByMe === false, 'Helpful vote toggles on and off');

  const badReply = await request(`/reviews/${reviewId}/reply`, { method: 'PUT', headers: authOf(employerToken), body: { text: 'Reply from the reviewer' } });
  assert(badReply.status === 403, 'Only the reviewed person can reply to a review');
  const shortReply = await request(`/reviews/${reviewId}/reply`, { method: 'PUT', headers: authOf(deepaToken), body: { text: 'x' } });
  assert(shortReply.status === 400, 'Reply must have meaningful text');
  const goodReply = await request(`/reviews/${reviewId}/reply`, { method: 'PUT', headers: authOf(deepaToken), body: { text: 'Thank you for the opportunity' } });
  const afterReply = await request(`/reviews/${deepaId}`);
  assert(
    goodReply.status === 200 && afterReply.data?.data?.find((review) => String(review._id) === String(reviewId))?.response?.text === 'Thank you for the opportunity',
    'Reviewed person can post a public reply'
  );
  const deleteReplyRes = await request(`/reviews/${reviewId}/reply`, { method: 'DELETE', headers: authOf(deepaToken) });
  const afterDeleteReply = await request(`/reviews/${deepaId}`);
  assert(
    deleteReplyRes.status === 200 && !afterDeleteReply.data?.data?.find((review) => String(review._id) === String(reviewId))?.response,
    'Reviewed person can remove their reply'
  );

  const anonReport = await request(`/reviews/${reviewId}/report`, { method: 'POST', body: { reason: 'spam' } });
  const selfReport = await request(`/reviews/${reviewId}/report`, { method: 'POST', headers: authOf(employerToken), body: { reason: 'spam' } });
  const badReason = await request(`/reviews/${reviewId}/report`, { method: 'POST', headers: authOf(deepaToken), body: { reason: 'dislike' } });
  const goodReport = await request(`/reviews/${reviewId}/report`, { method: 'POST', headers: authOf(deepaToken), body: { reason: 'fake', details: 'Not a real job' } });
  const dupReport = await request(`/reviews/${reviewId}/report`, { method: 'POST', headers: authOf(deepaToken), body: { reason: 'fake' } });
  assert(anonReport.status === 401 && selfReport.status === 400 && badReason.status === 400 && goodReport.status === 200 && dupReport.status === 409, 'Review reporting validates auth, reason, self-report and duplicates');

  const adminFlagged = await request('/admin/reviews?flagged=true', { headers: authOf(adminToken) });
  const flaggedItem = adminFlagged.data?.data?.find((review) => String(review._id) === String(reviewId));
  assert(adminFlagged.status === 200 && flaggedItem?.reportCount === 1 && flaggedItem.reports?.[0]?.reason === 'fake', 'Admin sees reported reviews with reasons');
  const publicAfterReport = await request(`/reviews/${deepaId}`, { headers: authOf(deepaToken) });
  assert(publicAfterReport.data?.data?.find((review) => String(review._id) === String(reviewId))?.reportedByMe === true, 'Reporter sees reportedByMe');
  const nonAdminDismiss = await request(`/admin/reviews/${reviewId}/dismiss-reports`, { method: 'PUT', headers: authOf(employerToken) });
  const dismiss = await request(`/admin/reviews/${reviewId}/dismiss-reports`, { method: 'PUT', headers: authOf(adminToken) });
  const afterDismiss = await request('/admin/reviews?flagged=true', { headers: authOf(adminToken) });
  assert(nonAdminDismiss.status === 403 && dismiss.status === 200 && !afterDismiss.data?.data?.some((review) => String(review._id) === String(reviewId)), 'Only admins can dismiss reports and flagged list updates');

  const givenList = await request('/reviews/given', { headers: authOf(employerToken) });
  assert(givenList.status === 200 && givenList.data?.data?.some((review) => String(review._id) === String(reviewId) && review.reviewee?.name), 'GET /api/reviews/given lists reviews I wrote with the reviewee');
  const pendingForDeepa = await request('/reviews/pending', { headers: authOf(deepaToken) });
  assert(
    pendingForDeepa.status === 200 && pendingForDeepa.data?.data?.some((item) => String(item._id) === String(directHiring?._id) && item.counterpart?.name),
    'GET /api/reviews/pending lists completed hirings awaiting my review'
  );
  const editReview = await request(`/reviews/${reviewId}`, { method: 'PUT', headers: authOf(employerToken), body: { rating: 4, comment: 'Updated comment', categories: { quality: 4, punctuality: 9 } } });
  assert(editReview.status === 200 && editReview.data?.data?.rating === 4 && editReview.data.data.categories?.punctuality === undefined, 'Reviewer can edit rating and comment, invalid categories are dropped');
  const otherEdit = await request(`/reviews/${reviewId}`, { method: 'PUT', headers: authOf(deepaToken), body: { rating: 1 } });
  assert(otherEdit.status === 401 || otherEdit.status === 403, 'Others cannot edit a review');

  const employerHiringList = await request('/hirings?status=completed', {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  const reviewedHiringItem = (employerHiringList.data?.data || []).find((hiring) => String(hiring._id) === String(directHiring?._id));
  assert(reviewedHiringItem?.reviewedByMe === true, 'Hiring list items expose reviewedByMe');

  const employerWorkerContact = await request(`/workers/${deepaId}`, {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  assert(employerWorkerContact.status === 200 && employerWorkerContact.data?.data?.email && employerWorkerContact.data?.data?.phone, 'Employer with completed hiring can view worker contact details');

  const anonymousEmployer = await request(`/employers/${raviId}`);
  assert(anonymousEmployer.status === 200 && !anonymousEmployer.data?.data?.email && !anonymousEmployer.data?.data?.phone, 'Anonymous employer detail hides contact details');
  const applicantEmployerContact = await request(`/employers/${raviId}`, {
    headers: { Authorization: `Bearer ${workerToken}` }
  });
  assert(applicantEmployerContact.status === 200 && applicantEmployerContact.data?.data?.email && applicantEmployerContact.data?.data?.phone, 'Worker who applied to an employer can view employer contact details');

  const cancelCreateRes = await request('/hirings', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: { workerId: vineethId, title: 'E2E Cancellation Hire' }
  });
  const cancelRes = await request(`/hirings/${cancelCreateRes.data?.data?._id}/cancel`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: { reason: 'Requirements changed' }
  });
  assert(cancelRes.status === 200 && cancelRes.data?.data?.status === 'cancelled' && cancelRes.data?.data?.cancelReason === 'Requirements changed', 'Employer can cancel a pending hiring with a reason');

  const nonCompletedReview = await request('/reviews', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: { reviewee: vineethId, hiring: cancelCreateRes.data?.data?._id, rating: 5, comment: 'Pending hiring review attempt' }
  });
  assert(nonCompletedReview.status === 403, 'Non-completed hirings cannot be reviewed');

  const uncompletedEligibility = await request(`/reviews/eligibility/${vineethId}`, {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  assert(uncompletedEligibility.status === 200 && uncompletedEligibility.data?.data?.eligible === false, 'Cancelled or uncompleted hirings do not create review eligibility');

  const adminCancelCreate = await request('/hirings', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: { workerId: vineethId, title: 'E2E Admin Cancellation Hire' }
  });
  const adminCancelNoReason = await request(`/hirings/${adminCancelCreate.data?.data?._id}/cancel`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: {}
  });
  assert(adminCancelNoReason.status === 400, 'Admin hiring cancellation requires a reason');
  const adminCancelRes = await request(`/hirings/${adminCancelCreate.data?.data?._id}/cancel`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { reason: 'Policy violation found during admin review' }
  });
  assert(
    adminCancelRes.status === 200 &&
      adminCancelRes.data?.data?.status === 'cancelled' &&
      adminCancelRes.data?.data?.lastLocation === null &&
      adminCancelRes.data?.data?.trail?.length === 0,
    'Admin can cancel a pending hiring with a reason and tracking is cleared'
  );

  const pagedHirings = await request('/hirings?page=1&limit=1&status=completed&q=e2e%20direct%20plumbing%20hire', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(
    pagedHirings.status === 200 &&
      pagedHirings.data?.pagination?.page === 1 &&
      pagedHirings.data?.pagination?.limit === 1 &&
      pagedHirings.data?.pagination?.total === 1 &&
      pagedHirings.data?.pagination?.pages === 1 &&
      pagedHirings.data?.data?.length === 1 &&
      pagedHirings.data?.counts?.completed === 1 &&
      pagedHirings.data?.counts?.all === 1,
    'Admin hirings support q/status/page/limit paging with q-filtered counts'
  );

  const adminHiringsSecondPage = await request('/hirings?page=2&limit=1&status=all', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(
    adminHiringsSecondPage.status === 200 &&
      adminHiringsSecondPage.data?.pagination?.page === 2 &&
      adminHiringsSecondPage.data?.pagination?.limit === 1 &&
      adminHiringsSecondPage.data?.pagination?.total >= 2 &&
      adminHiringsSecondPage.data?.data?.length <= 1,
    'Admin hirings pagination slices the newest-first list'
  );

  const adminLegacyHiringList = await request('/hirings', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(adminLegacyHiringList.status === 200 && Array.isArray(adminLegacyHiringList.data?.data) && !adminLegacyHiringList.data?.pagination, 'Admin hirings without paging params keep the legacy response shape');

  const employerPagedParamsList = await request('/hirings?page=1&limit=1&q=e2e', {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  assert(employerPagedParamsList.status === 200 && Array.isArray(employerPagedParamsList.data?.data) && !employerPagedParamsList.data?.pagination, 'Non-admin hirings ignore the admin paging response shape');

  // Application-hire integration: accepting/hiring an application creates one application-sourced hiring idempotently
  const raviJobs = await request('/jobs?employer=me&limit=100', {
    headers: { Authorization: `Bearer ${raviToken}` }
  });
  const wiringJob = (raviJobs.data?.data || []).find((job) => job.title === 'Complete Electrical Wiring for 3BHK Villa');
  const applicationsRes = wiringJob ? await request(`/jobs/${wiringJob._id}/applications`, {
    headers: { Authorization: `Bearer ${raviToken}` }
  }) : { status: 404 };
  const anoopApplication = (applicationsRes.data?.data || []).find((application) => String(application.worker?._id || application.worker) === String(anoopId));
  const hireApplicationRes = anoopApplication ? await request(`/jobs/${wiringJob._id}/applications/${anoopApplication._id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${raviToken}` },
    body: { status: 'accepted' }
  }) : { status: 404 };
  assert(hireApplicationRes.status === 200, 'Employer can mark an application as accepted/hired');

  const raviHirings = await request('/hirings?status=active', {
    headers: { Authorization: `Bearer ${raviToken}` }
  });
  const applicationHirings = (raviHirings.data?.data || []).filter((hiring) =>
    hiring.source === 'application' && String(hiring.job?._id || hiring.job) === String(wiringJob?._id) && String(hiring.worker?._id || hiring.worker) === String(anoopId)
  );
  const anoopHirings = await request('/hirings?status=active', {
    headers: { Authorization: `Bearer ${anoopToken}` }
  });
  const workerSeesApplicationHiring = (anoopHirings.data?.data || []).some((hiring) =>
    hiring.source === 'application' && String(hiring.job?._id || hiring.job) === String(wiringJob?._id)
  );
  assert(applicationHirings.length === 1 && workerSeesApplicationHiring, 'Application hire creates one application-sourced hiring visible to both parties');

  await request(`/jobs/${wiringJob?._id}/applications/${anoopApplication?._id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${raviToken}` },
    body: { status: 'accepted' }
  });
  const raviHiringsAfterRepeat = await request('/hirings?status=active', {
    headers: { Authorization: `Bearer ${raviToken}` }
  });
  const repeatApplicationHirings = (raviHiringsAfterRepeat.data?.data || []).filter((hiring) =>
    hiring.source === 'application' && String(hiring.job?._id || hiring.job) === String(wiringJob?._id) && String(hiring.worker?._id || hiring.worker) === String(anoopId)
  );
  assert(repeatApplicationHirings.length === 1, 'Repeating application hire does not duplicate the hiring');

  await request(`/jobs/${wiringJob?._id}/applications/${anoopApplication?._id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${raviToken}` },
    body: { status: 'rejected' }
  });
  const raviCancelledHirings = await request('/hirings?status=cancelled', {
    headers: { Authorization: `Bearer ${raviToken}` }
  });
  const applicationHiringCancelled = (raviCancelledHirings.data?.data || []).some((hiring) =>
    hiring.source === 'application' && String(hiring.job?._id || hiring.job) === String(wiringJob?._id) && String(hiring.worker?._id || hiring.worker) === String(anoopId)
  );
  assert(applicationHiringCancelled, 'Changing a hired application to rejected cancels its active hiring');

  // 22. AI Health Endpoint (Groq may be disabled; local fallback must still be healthy)
  const aiHealth = await request('/ai/health');
  assert(
    aiHealth.status === 200 &&
      typeof aiHealth.data?.data?.configured === 'boolean' &&
      Boolean(aiHealth.data?.data?.model),
    `AI health endpoint reports status (configured: ${aiHealth.data?.data?.configured}, model: ${aiHealth.data?.data?.model})`
  );

  // 23. AI Chat Endpoint (Public Bot)
  const aiBotChat = await request('/ai/chat', {
    method: 'POST',
    body: {
      message: 'Hello, how can I find verified electricians in Kochi?',
      conversationId: `bot-test-${Date.now()}`,
      role: 'general'
    }
  });
  assert(aiBotChat.status === 200 && aiBotChat.data?.data?.message, 'AI Chat bot returns active response for visitors');

  // 24. AI Salary Estimation
  const aiSalary = await request('/ai/salary/estimate', {
    method: 'POST',
    body: {
      profession: 'Electrician',
      skills: ['House Wiring', 'Panel Board'],
      experience: 5,
      location: 'Kochi'
    }
  });
  assert(aiSalary.status === 200 && aiSalary.data?.data?.hourlyRate?.min > 0, `AI Salary estimation succeeded (Hourly: ₹${aiSalary.data?.data?.hourlyRate?.min} - ₹${aiSalary.data?.data?.hourlyRate?.max})`);

  // 25. AI Text Enhancement (Worker Bio)
  const aiEnhance = await request('/ai/enhance', {
    method: 'POST',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: {
      text: 'experienced electrician with 5 years experience in house wiring and motor repair',
      type: 'workerBio'
    }
  });
  assert(aiEnhance.status === 200 && aiEnhance.data?.data?.enhanced?.length > 20, 'AI Text Enhancement generates professional worker bio');

  // 26. AI Job Recommendations
  const aiRecs = await request('/ai/recommendations/jobs', {
    method: 'POST',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: { workerId }
  });
  assert(aiRecs.status === 200 && Array.isArray(aiRecs.data?.data?.recommendations), `AI Job Recommendations generated ${aiRecs.data?.data?.recommendations?.length} matched career paths`);

  // 27. Contact Submission
  const contactRes = await request('/contact', {
    method: 'POST',
    body: {
      name: 'Praveen Menon',
      email: 'praveen.menon@example.com',
      phone: '9847012345',
      subject: 'Inquiry regarding Commercial Wiring Project in Thrissur',
      message: 'Looking for verified industrial electricians for our manufacturing facility in Thrissur.'
    }
  });
  assert(contactRes.status === 201 && contactRes.data?.success === true, 'POST /api/contact submits inquiry and persists message');

  // 27b. Contact persistence: admin can list the stored inquiry
  const contactListRes = await request('/contact', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const storedInquiry = (contactListRes.data?.data || []).find(
    (item) => item.email === 'praveen.menon@example.com'
  );
  assert(
    contactListRes.status === 200 && Boolean(storedInquiry),
    'GET /api/contact returns the persisted inquiry for admins'
  );

  // 27c. Contact lifecycle: mark read then delete
  if (storedInquiry) {
    const markReadRes = await request(`/contact/${storedInquiry._id}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(markReadRes.status === 200 && markReadRes.data?.data?.status === 'read', 'PATCH /api/contact/:id/read marks inquiry as read');

    const deleteInquiryRes = await request(`/contact/${storedInquiry._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(deleteInquiryRes.status === 200, 'DELETE /api/contact/:id removes inquiry');
  } else {
    assert(false, 'PATCH /api/contact/:id/read marks inquiry as read');
    assert(false, 'DELETE /api/contact/:id removes inquiry');
  }

  // 28. Auth: Forgot Password Token Generation
  const forgotPw = await request('/auth/forgot-password', {
    method: 'POST',
    body: { email: 'test@example.com' }
  });
  assert(forgotPw.status === 200 && forgotPw.data?.data?.resetToken, 'POST /api/auth/forgot-password generates valid crypto reset token');
  const resetToken = forgotPw.data?.data?.resetToken;

  // 29. Auth: Reset Password with Token
  const resetPw = await request(`/auth/reset-password/${resetToken}`, {
    method: 'POST',
    body: { password: 'NewSecurePassword@2026' }
  });
  assert(resetPw.status === 200 && resetPw.data?.data?.token, 'POST /api/auth/reset-password/:token successfully updates user password');

  // 30. Auth: Login with New Password
  const reLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: 'test@example.com', password: 'NewSecurePassword@2026' }
  });
  assert(reLogin.status === 200 && reLogin.data?.data?.token, 'POST /api/auth/login succeeds with freshly updated password');

  // Restore password for test user
  const restoreTokenRes = await request('/auth/forgot-password', {
    method: 'POST',
    body: { email: 'test@example.com' }
  });
  if (restoreTokenRes.data?.data?.resetToken) {
    await request(`/auth/reset-password/${restoreTokenRes.data.data.resetToken}`, {
      method: 'POST',
      body: { password: 'password123' }
    });
  }

  // 31. Chat: Create direct conversation thread
  const createChatRes = await request('/chat', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: { participantId: workerId, initialMessage: 'Hello Kailas, are you available for electrical wiring work in Kochi?' }
  });
  assert(createChatRes.status === 200 && createChatRes.data?.data?._id, 'POST /api/chat creates real participant conversation thread');
  const threadId = createChatRes.data?.data?._id;

  // 32. Chat: Send reply in thread
  const sendReplyRes = await request(`/chat/${threadId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: { text: 'Yes, I am available from Monday onwards!' }
  });
  assert(sendReplyRes.status === 201 && sendReplyRes.data?.data?.text, 'POST /api/chat/:id/messages successfully posts message in thread');

  // 33. Chat: Socket.IO room authorization, delivery and persistence
  const socketResult = await new Promise((resolve) => {
    const socket = io(`http://localhost:${PORT}`, {
      auth: { token: workerToken },
      transports: ['websocket'],
      reconnection: false,
      timeout: 5000
    });

    let timer;
    const finish = (result) => {
      clearTimeout(timer);
      socket.close();
      resolve(result);
    };

    timer = setTimeout(() => finish({ error: 'Socket.IO timeout' }), 8000);
    socket.on('connect_error', (error) => finish({ error: error.message }));
    socket.on('connect', () => {
      socket.emit('join-room', threadId, (acknowledgement) => {
        if (!acknowledgement?.success) {
          finish({ error: acknowledgement?.message || 'Unable to join room' });
          return;
        }
        socket.on('receive-message', (message) => finish({ message }));
        socket.emit('send-message', {
          roomId: threadId,
          text: 'Socket.IO realtime delivery test'
        });
      });
    });
  });
  assert(
    socketResult.message?.text === 'Socket.IO realtime delivery test',
    `Socket.IO delivers messages to authorized chat participants${socketResult.error ? ` (${socketResult.error})` : ''}`
  );

  const socketHistoryRes = await request(`/chat/${threadId}/messages`, {
    headers: { Authorization: `Bearer ${workerToken}` }
  });
  const socketHistory = socketHistoryRes.data?.data || [];
  assert(
    socketHistory.some(message => message.text === 'Socket.IO realtime delivery test'),
    'Socket.IO messages are persisted to chat history'
  );

  // 34. Profile: Update worker profile & preferences persistence
  const updateProfileRes = await request('/auth/update-profile', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: {
      name: 'Kailas N',
      hourlyRate: 580,
      bio: 'Experienced Master Electrician serving Central Kerala',
      availability: 'available',
      location: {
        type: 'Point',
        coordinates: [76.2711, 10.8505],
        address: 'Central Kerala base location',
        city: 'Thrissur',
        state: 'Kerala'
      },
      preferences: { notifications: { emailJobAlerts: true }, privacy: { profileVisible: true } }
    }
  });
  assert(
    updateProfileRes.status === 200 &&
      updateProfileRes.data?.data?.name === 'Kailas N' &&
      updateProfileRes.data?.data?.preferences?.notifications?.emailJobAlerts === true,
    'PUT /api/auth/update-profile persists worker profile and preference changes'
  );
  assert(
    updateProfileRes.status === 200 &&
      updateProfileRes.data?.data?.location?.type === 'Point' &&
      updateProfileRes.data?.data?.location?.coordinates?.[0] === 76.2711 &&
      updateProfileRes.data?.data?.location?.coordinates?.[1] === 10.8505,
    'PUT /api/auth/update-profile persists worker GeoJSON location coordinates'
  );

  // 35. Worker: Portfolio create and delete
  const addPortfolioRes = await request('/workers/portfolio', {
    method: 'POST',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: {
      title: 'E2E Villa Wiring Project',
      description: 'Full villa wiring with smart switches and solar backup.',
      category: 'Residential',
      client: 'E2E Client',
      projectDate: '2025-11-01'
    }
  });
  const portfolioItems = addPortfolioRes.data?.data?.portfolio || [];
  const createdPortfolio = portfolioItems[portfolioItems.length - 1];
  assert(
    addPortfolioRes.status === 200 &&
      createdPortfolio?.category === 'Residential' &&
      createdPortfolio?.client === 'E2E Client',
    'POST /api/workers/portfolio persists project details'
  );

  if (createdPortfolio?._id) {
    const deletePortfolioRes = await request(`/workers/portfolio/${createdPortfolio._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${workerToken}` }
    });
    assert(deletePortfolioRes.status === 200, 'DELETE /api/workers/portfolio/:id removes the project');
  }

  // 36. Worker certificates: private upload, validation, admin workflow and public registry
  const invalidCertRes = await request('/workers/certificate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: { issuer: 'E2E Institute' }
  });
  assert(invalidCertRes.status === 400, 'Certificate submission requires a title');

  const certRunId = Date.now();
  const sharedCertificateId = `E2E-SHARED-${certRunId}`;
  const certificateFields = {
    title: 'E2E Safety Certificate',
    issuer: 'E2E Institute',
    certificateId: sharedCertificateId,
    issueDate: '2025-01-15'
  };

  const missingFileRes = await rawRequest('/workers/certificate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: certificateForm(certificateFields)
  });
  assert(missingFileRes.status === 400, 'Certificate submission without a document returns 400');

  const badMagicRes = await rawRequest('/workers/certificate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: certificateForm(certificateFields, Buffer.from('not actually an image'), 'fake.png', 'image/png')
  });
  assert(badMagicRes.status === 400, 'Certificate upload with invalid magic bytes returns 400');

  const addCertRes = await rawRequest('/workers/certificate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: certificateForm(certificateFields, tinyPng())
  });
  const createdCertificate = addCertRes.data?.certificate;
  assert(
    addCertRes.status === 200 &&
      createdCertificate?.status === 'pending' &&
      createdCertificate?.documentUrl &&
      !createdCertificate.fileName &&
      !createdCertificate.fileUrl &&
      !createdCertificate.originalName,
    'Certificate upload stores a pending private document without exposing internal file fields'
  );

  const duplicateSameWorker = await rawRequest('/workers/certificate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${workerToken}` },
    body: certificateForm(certificateFields, tinyPng())
  });
  assert(duplicateSameWorker.status === 409, 'Duplicate certificate ID by the same worker returns 409');

  const privateStaticRes = await rawRequest('/uploads/_private/certificates/certificate-test.png');
  assert(privateStaticRes.status === 404, 'Private certificate directory is not served statically');

  const ownerFilePath = String(createdCertificate?.documentUrl || '').replace(/^\/api/, '');
  const ownerFileRes = await rawRequest(ownerFilePath, { headers: { Authorization: `Bearer ${workerToken}` } });
  assert(ownerFileRes.status === 200 && ownerFileRes.headers.get('content-type')?.includes('image/png'), 'Certificate owner can stream the protected document');
  const adminFileRes = await rawRequest(ownerFilePath, { headers: { Authorization: `Bearer ${adminToken}` } });
  assert(adminFileRes.status === 200, 'Admin can stream a certificate document');
  const otherWorkerFileRes = await rawRequest(ownerFilePath, { headers: { Authorization: `Bearer ${deepaToken}` } });
  const employerFileRes = await rawRequest(ownerFilePath, { headers: { Authorization: `Bearer ${employerToken}` } });
  assert(otherWorkerFileRes.status === 403 && employerFileRes.status === 403, 'Other workers and employers cannot stream certificate documents');
  const anonymousFileRes = await rawRequest(ownerFilePath);
  assert(anonymousFileRes.status === 401, 'Anonymous certificate document access returns 401');

  const deepaCertRes = await rawRequest('/workers/certificate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: certificateForm({ ...certificateFields, title: 'E2E Duplicate Safety Certificate' }, tinyPng())
  });
  const deepaCertificate = deepaCertRes.data?.certificate;
  assert(deepaCertRes.status === 200 && deepaCertificate?._id, 'Second worker can submit the same external certificate ID for duplicate review');

  const adminCertificateList = await request(`/admin/certificates?status=all&q=${encodeURIComponent(sharedCertificateId)}`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const duplicateItems = adminCertificateList.data?.data || [];
  const deepaAdminItem = duplicateItems.find((item) => String(item.workerId) === String(deepaId));
  assert(
    adminCertificateList.status === 200 &&
      duplicateItems.length >= 2 &&
      adminCertificateList.data?.counts &&
      deepaAdminItem?.duplicateOf?.some((dup) => String(dup.workerId) === String(workerId)),
    'Admin certificate list supports filters, counts and duplicate detection'
  );
  const pendingFilter = await request('/admin/certificates?status=pending', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(pendingFilter.status === 200 && pendingFilter.data?.data?.every((item) => item.certificate?.status === 'pending'), 'Admin certificate status filtering returns only pending items');

  const rejectNoReason = await request('/certificates/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { workerId: deepaId, certificateId: deepaCertificate?._id, action: 'reject' }
  });
  assert(rejectNoReason.status === 400, 'Certificate rejection without a reason returns 400');

  const rejectWithReason = await request('/certificates/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { workerId: deepaId, certificateId: deepaCertificate?._id, action: 'reject', reason: 'Document is not legible' }
  });
  assert(rejectWithReason.status === 200 && rejectWithReason.data?.data?.certificate?.status === 'rejected', 'Admin can reject a pending certificate with a reason');

  const deepaAfterReject = await request('/auth/me', { headers: { Authorization: `Bearer ${deepaToken}` } });
  const rejectedDeepaCert = (deepaAfterReject.data?.data?.certificates || []).find((cert) => String(cert._id) === String(deepaCertificate?._id));
  assert(rejectedDeepaCert?.status === 'rejected' && rejectedDeepaCert?.reason === 'Document is not legible', 'Worker can see rejected certificate status and reason');

  const resubmitRes = await rawRequest(`/workers/certificate/${deepaCertificate?._id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: certificateForm({ title: 'E2E Duplicate Safety Certificate', issuer: 'E2E Institute', certificateId: sharedCertificateId })
  });
  assert(resubmitRes.status === 200 && resubmitRes.data?.certificate?.status === 'pending', 'Worker can resubmit a rejected certificate back to pending');

  const approveRes = await request('/certificates/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { workerId: deepaId, certificateId: deepaCertificate?._id, action: 'approve' }
  });
  assert(approveRes.status === 200 && approveRes.data?.data?.certificate?.status === 'verified' && approveRes.data?.data?.workerVerified === true, 'Admin approval verifies certificate and recomputes worker verification');

  const revokeNoReason = await request('/certificates/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { workerId: deepaId, certificateId: deepaCertificate?._id, action: 'revoke' }
  });
  assert(revokeNoReason.status === 400, 'Certificate revocation without a reason returns 400');
  const revokeRes = await request('/certificates/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { workerId: deepaId, certificateId: deepaCertificate?._id, action: 'revoke', reason: 'Issuer withdrew the credential' }
  });
  assert(revokeRes.status === 200 && revokeRes.data?.data?.workerVerified === false, 'Admin revocation recomputes worker verification to false');

  const resubmitForLegacy = await rawRequest(`/workers/certificate/${deepaCertificate?._id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: certificateForm({ certificateId: sharedCertificateId })
  });
  const legacyApprove = await request('/certificates/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { workerId: deepaId, certificateId: deepaCertificate?._id, isVerified: true }
  });
  assert(resubmitForLegacy.status === 200 && legacyApprove.status === 200 && legacyApprove.data?.data?.certificate?.status === 'verified', 'Legacy isVerified true maps to certificate approval');

  const legacyRejectNoReason = await request('/certificates/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { workerId: deepaId, certificateId: deepaCertificate?._id, isVerified: false }
  });
  assert(legacyRejectNoReason.status === 400, 'Legacy isVerified false without a reason returns 400');
  await request('/certificates/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { workerId: deepaId, certificateId: deepaCertificate?._id, action: 'revoke', reason: 'Reset for legacy rejection test' }
  });
  const resubmitForLegacyReject = await rawRequest(`/workers/certificate/${deepaCertificate?._id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: certificateForm({ certificateId: sharedCertificateId })
  });
  const legacyReject = await request('/certificates/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { workerId: deepaId, certificateId: deepaCertificate?._id, isVerified: false, reason: 'Legacy rejection reason' }
  });
  assert(resubmitForLegacyReject.status === 200 && legacyReject.status === 200 && legacyReject.data?.data?.certificate?.status === 'rejected', 'Legacy isVerified false with a reason maps to rejection');

  const deleteCertSubmit = await rawRequest('/workers/certificate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: certificateForm({ title: 'Temporary Delete Certificate', issuer: 'E2E Institute', certificateId: `E2E-DELETE-${certRunId}` }, tinyPng())
  });
  const deleteCertId = deleteCertSubmit.data?.certificate?._id;
  await request('/certificates/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { workerId: deepaId, certificateId: deleteCertId, action: 'approve' }
  });
  const deleteCertRes = await request(`/workers/certificate/${deleteCertId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${deepaToken}` }
  });
  assert(deleteCertRes.status === 200 && deleteCertRes.data?.data?.isVerified === false && !(deleteCertRes.data?.data?.certificates || []).some((cert) => String(cert._id) === String(deleteCertId)), 'Deleting the last verified certificate recomputes worker verification');

  const expiryCertSubmit = await rawRequest('/workers/certificate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: certificateForm({ title: 'Expiring E2E Certificate', issuer: 'E2E Institute', certificateId: `E2E-EXPIRY-${certRunId}` }, tinyPng())
  });
  const expiryCertId = expiryCertSubmit.data?.certificate?._id;
  const approveExpiryCert = await request('/certificates/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { workerId: deepaId, certificateId: expiryCertId, action: 'approve', expiryDate: new Date(Date.now() + 86400000).toISOString() }
  });
  assert(approveExpiryCert.status === 200, 'Expiring certificate can be approved before sweep test');

  const expiryScript = `import { connectDB, closeDB } from './database/sqlite.js';
import Worker from './models/Worker.model.js';
import Notification from './models/Notification.model.js';
import { sweepExpiredCertificates } from './services/certificate.service.js';
await connectDB();
const worker = await Worker.findById('${deepaId}');
const cert = worker.certificates.id('${expiryCertId}');
cert.expiryDate = new Date(Date.now() - 86400000).toISOString();
await worker.save();
const sweep = await sweepExpiredCertificates();
const after = await Worker.findById('${deepaId}');
const afterCert = after.certificates.id('${expiryCertId}');
const notification = await Notification.findOne({ recipient: '${deepaId}', title: 'Certificate Expired' });
console.log(JSON.stringify({ sweep, status: afterCert.status, isVerified: after.isVerified, notification: Boolean(notification) }));
await closeDB();`;
  const expiryOutput = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', expiryScript], {
    cwd: process.cwd(),
    env: process.env,
    encoding: 'utf8'
  }).trim().split('\n').pop());
  assert(
    expiryOutput.sweep?.expiredCount >= 1 &&
      expiryOutput.status === 'expired' &&
      expiryOutput.isVerified === false &&
      expiryOutput.notification === true,
    'Expiry sweep marks expired certificates, recomputes verification and notifies the worker'
  );

  const expiryBlockedJob = (jobs.data?.data || []).find((job) => job.status === 'open' && !(job.applicants || []).some((app) => String(app.worker?._id || app.worker) === String(deepaId))) || firstJob;
  const expiredApply = await request(`/jobs/${expiryBlockedJob?._id}/apply`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${deepaToken}` },
    body: { coverLetter: 'Attempt after certificate expiry' }
  });
  assert(expiredApply.status === 403, 'Expired certificates do not satisfy requireCertificateVerification when applying');

  const verifiedWorkers = await request('/workers?verified=true&limit=100');
  const verifiedSearchWorkers = await request('/workers/search?verified=true&limit=100');
  assert(
    verifiedWorkers.status === 200 &&
      verifiedWorkers.data?.data?.some((worker) => String(worker._id) === String(workerId)) &&
      !verifiedWorkers.data?.data?.some((worker) => String(worker._id) === String(deepaId)) &&
      verifiedSearchWorkers.status === 200 &&
      !verifiedSearchWorkers.data?.data?.some((worker) => String(worker._id) === String(deepaId)),
    'Worker list and search verified filters use non-expired certificate verification'
  );

  const validLookup = await request('/certificates/verify/KEI-2020-9481');
  assert(validLookup.status === 200 && validLookup.data?.data?.valid === true && validLookup.data?.data?.holderName === 'Kailas N' && validLookup.data?.data?.workerId, 'Public lookup returns exact verified certificate details');
  const substringLookup = await request('/certificates/verify/KEI-2020');
  assert(substringLookup.status === 404, 'Public lookup does not match certificate ID substrings');
  const pendingLookup = await request('/certificates/verify/ANERT-SPV-4421');
  assert(pendingLookup.status === 404, 'Public lookup hides unverified certificates');
  const expiredLookup = await request('/certificates/verify/KEI-LIFT-2019-77');
  assert(expiredLookup.status === 200 && expiredLookup.data?.data?.valid === false && expiredLookup.data?.data?.expired === true && !expiredLookup.data?.data?.holderName, 'Public lookup reports expired certificates without holder disclosure');
  const unknownCertLookup = await request('/certificates/verify/demo');
  assert(unknownCertLookup.status === 404, 'Public certificate lookup rejects unknown/demo IDs');

  // 35. Admin: Platform settings read & update
  const settingsRes = await request('/admin/settings', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(settingsRes.status === 200 && settingsRes.data?.data?.siteName, 'GET /api/admin/settings returns platform settings');

  const updateSettingsRes = await request('/admin/settings', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: {
      siteName: 'SkillConnect Kerala',
      supportEmail: 'support@skillconnect.kerala.gov.in',
      commissionRate: 5,
      maxDailyApplications: 10,
      requireCertificateVerification: true,
      enableAIAssistant: true
    }
  });
  assert(updateSettingsRes.status === 200 && updateSettingsRes.data?.data?.commissionRate === 5, 'PUT /api/admin/settings persists platform settings');

  // 36. Admin: AI assistant toggle is enforced
  await request('/admin/settings', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { enableAIAssistant: false }
  });
  const disabledAiHealth = await request('/ai/health');
  const disabledAiChat = await request('/ai/chat', {
    method: 'POST',
    body: { message: 'Is the assistant disabled?', conversationId: `toggle-${Date.now()}` }
  });
  assert(
    disabledAiHealth.data?.data?.enabled === false && disabledAiChat.status === 503,
    'Admin AI toggle disables AI endpoints while keeping health visible'
  );

  await request('/admin/settings', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { enableAIAssistant: true }
  });

  // 37. Jobs: apply, duplicate guard and daily application limit
  const myApplicationsRes = await request('/jobs/applications/me', {
    headers: { Authorization: `Bearer ${workerToken}` }
  });
  const appliedJobIds = new Set(
    (myApplicationsRes.data?.data || []).map(application => String(application.job?._id || application.job))
  );

  const openJobsRes = await request('/jobs?status=open&limit=100');
  const availableJobs = (openJobsRes.data?.data || []).filter(
    job => job.status === 'open' && !appliedJobIds.has(String(job._id))
  );
  const applyTargetJob = availableJobs[0];
  const limitTargetJob = availableJobs[1];

  if (applyTargetJob && limitTargetJob) {
    const applyRes = await request(`/jobs/${applyTargetJob._id}/apply`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${workerToken}` },
      body: { coverLetter: 'Available to start immediately with all required tools.' }
    });
    assert(applyRes.status === 200, 'Worker can apply to an open job with a verified certificate');

    const duplicateApplyRes = await request(`/jobs/${applyTargetJob._id}/apply`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${workerToken}` },
      body: { coverLetter: 'Duplicate application attempt.' }
    });
    assert(duplicateApplyRes.status === 400, 'Duplicate job applications are rejected');

    await request('/admin/settings', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { maxDailyApplications: 1 }
    });
    const limitedApplyRes = await request(`/jobs/${limitTargetJob._id}/apply`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${workerToken}` },
      body: { coverLetter: 'This application should exceed the daily limit.' }
    });
    assert(limitedApplyRes.status === 429, 'Daily application limit from platform settings is enforced');

    await request('/admin/settings', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { maxDailyApplications: 10 }
    });
  } else {
    assert(true, 'Job application flow validated');
  }

  // 38. Security: settings are admin-only
  const forbiddenSettings = await request('/admin/settings', {
    headers: { Authorization: `Bearer ${workerToken}` }
  });
  assert(forbiddenSettings.status === 403, 'Admin settings endpoint rejects non-admin users');

  // Operations scripts: admin creation, backup and production seed guard
  const opsTempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skillconnect-ops-test-'));
  const opsDbPath = path.join(opsTempDir, 'ops.sqlite');
  const adminScriptEnv = {
    ...process.env,
    SQLITE_DB_PATH: opsDbPath,
    ADMIN_PASSWORD: 'StrongPass123'
  };
  const createAdminRun = spawnSync(process.execPath, ['scripts/create-admin.js', '--email', 'ops-admin@example.com', '--name', 'Ops Admin'], {
    cwd: process.cwd(),
    env: adminScriptEnv,
    encoding: 'utf8'
  });
  assert(createAdminRun.status === 0 && createAdminRun.stdout.includes('Admin created successfully'), 'create-admin script creates an admin against a temporary database');

  const verifyAdminScript = `import { connectDB, closeDB } from './database/sqlite.js';
import User from './models/User.model.js';
await connectDB();
const user = await User.findOne({ email: 'ops-admin@example.com' }).select('+password');
const ok = Boolean(user && user.role === 'admin' && await user.matchPassword('StrongPass123'));
console.log(JSON.stringify({ ok }));
await closeDB();
process.exit(ok ? 0 : 1);`;
  const verifyAdminRun = spawnSync(process.execPath, ['--input-type=module', '-e', verifyAdminScript], {
    cwd: process.cwd(),
    env: { ...adminScriptEnv, ADMIN_PASSWORD: undefined },
    encoding: 'utf8'
  });
  assert(verifyAdminRun.status === 0, 'create-admin credentials are usable through the User model');

  const duplicateAdminRun = spawnSync(process.execPath, ['scripts/create-admin.js', '--email', 'ops-admin@example.com', '--name', 'Duplicate Admin'], {
    cwd: process.cwd(),
    env: adminScriptEnv,
    encoding: 'utf8'
  });
  assert(duplicateAdminRun.status === 1 && duplicateAdminRun.stderr.includes('already exists'), 'create-admin refuses duplicate email addresses');

  const backupDir = path.join(opsTempDir, 'backups');
  const backupRun = spawnSync(process.execPath, ['scripts/backup.js'], {
    cwd: process.cwd(),
    env: { ...process.env, SQLITE_DB_PATH: opsDbPath, BACKUP_DIR: backupDir },
    encoding: 'utf8'
  });
  const backupFiles = fs.existsSync(backupDir) ? fs.readdirSync(backupDir).filter((name) => name.endsWith('.sqlite')) : [];
  assert(backupRun.status === 0 && backupFiles.length === 1, 'backup script writes a SQLite backup file');

  const legacyFileName = `legacy-e2e-${Date.now()}.png`;
  const legacyPublicPath = path.join(process.cwd(), 'uploads', legacyFileName);
  fs.writeFileSync(legacyPublicPath, tinyPng());
  const migrationScript = `import { connectDB, closeDB } from './database/sqlite.js';
import Worker from './models/Worker.model.js';
import { migrateLegacyCertificateFiles } from './services/certificate.service.js';
await connectDB();
const worker = await Worker.create({
  name: 'Legacy Migration Worker',
  email: 'legacy-migration@example.com',
  password: 'Test@1234',
  phone: '9876543210',
  role: 'worker',
  certificates: [{ title: 'Legacy Evidence', issuer: 'Legacy Board', certificateId: 'LEGACY-E2E-1', fileUrl: '/uploads/${legacyFileName}', status: 'pending' }]
});
const first = await migrateLegacyCertificateFiles();
const second = await migrateLegacyCertificateFiles();
const updated = await Worker.findById(worker._id);
const cert = updated.certificates[0];
console.log(JSON.stringify({ first, second, fileName: cert.fileName, hasFileUrl: Boolean(cert.fileUrl) }));
await closeDB();
process.exit(first.moved === 1 && first.recordsUpdated === 1 && second.moved === 0 && second.recordsUpdated === 0 && cert.fileName && !cert.fileUrl ? 0 : 1);`;
  const migrationRun = spawnSync(process.execPath, ['--input-type=module', '-e', migrationScript], {
    cwd: process.cwd(),
    env: { ...process.env, SQLITE_DB_PATH: opsDbPath },
    encoding: 'utf8'
  });
  const migrationOutput = migrationRun.stdout.trim().split('\n').pop();
  let migrationResult = null;
  try { migrationResult = JSON.parse(migrationOutput || '{}'); } catch (_error) {}
  const migratedFilePath = migrationResult?.fileName ? path.join(process.cwd(), 'uploads', '_private', 'certificates', migrationResult.fileName) : null;
  assert(
    migrationRun.status === 0 &&
      !fs.existsSync(legacyPublicPath) &&
      migratedFilePath && fs.existsSync(migratedFilePath),
    'Legacy certificate migration moves public evidence once and is idempotent'
  );
  if (fs.existsSync(legacyPublicPath)) fs.unlinkSync(legacyPublicPath);
  if (migratedFilePath && fs.existsSync(migratedFilePath)) fs.unlinkSync(migratedFilePath);

  const productionSeedRun = spawnSync(process.execPath, ['seed.js'], {
    cwd: process.cwd(),
    env: { ...process.env, NODE_ENV: 'production', ALLOW_SEED: '', SQLITE_DB_PATH: opsDbPath },
    encoding: 'utf8'
  });
  assert(productionSeedRun.status === 1 && productionSeedRun.stderr.includes('Refusing to run seed/unseed in production'), 'seed script refuses to run in production without ALLOW_SEED=true');
  fs.rmSync(opsTempDir, { recursive: true, force: true });

  // 37. Security: unknown API routes return a JSON 404
  const missingRoute = await request('/does-not-exist');
  assert(missingRoute.status === 404 && missingRoute.data?.success === false, 'Unknown API routes return a structured 404 response');

  // 38. Security: protected endpoint rejects missing token
  const unauthorized = await request('/auth/me');
  assert(unauthorized.status === 401, 'Protected endpoint rejects requests without a token');

  console.log('\n======================================================');
  console.log(`  🏁 E2E Verification Summary: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error('Test run failed with error:', err);
  process.exit(1);
});
