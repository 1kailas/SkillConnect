/**
 * SkillConnect Kerala - Full End-to-End API & Workflow Verification Suite
 */
import http from 'http';

const API_BASE = 'http://localhost:5000/api';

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

async function runTests() {
  console.log('\n🚀 Running SkillConnect Full E2E & Workflow Verification...\n');

  // 1. Health check
  const health = await request('/health');
  assert(health.status === 200 && health.data?.database === 'SQLite', 'Health endpoint reports SQLite engine status 200');

  // 2. Auth: Worker Login (kailas62827@gmail.com)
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

  // 7. Job Search by keyword
  const searchJobs = await request('/jobs?search=Electrician');
  assert(searchJobs.status === 200 && searchJobs.data?.data?.length > 0, 'Keyword search for "Electrician" jobs works');

  // 8. Single Job by ID
  if (firstJob) {
    const singleJob = await request(`/jobs/${firstJob._id}`);
    assert(singleJob.status === 200 && singleJob.data?.data?.title === firstJob.title, `GET /api/jobs/:id retrieves "${firstJob.title}"`);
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

  // 11. Employer's Own Jobs (employer=me)
  const employerJobs = await request('/jobs?employer=me', {
    headers: { Authorization: `Bearer ${employerToken}` }
  });
  assert(employerJobs.status === 200 && Array.isArray(employerJobs.data?.data), 'GET /api/jobs?employer=me filters by authenticated employer');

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

  // 17. Reviews for worker
  const reviews = await request(`/reviews/${workerId}`);
  assert(reviews.status === 200 && Array.isArray(reviews.data?.data), `GET /api/reviews/:userId retrieves reviews for worker`);

  // 18. Admin: Platform Stats
  const adminStats = await request('/admin/stats', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(adminStats.status === 200 && adminStats.data?.data?.users?.total >= 10, `Admin stats reports ${adminStats.data?.data?.users?.total} total users`);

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

  // 22. AI Health Endpoint
  const aiHealth = await request('/ai/health');
  assert(aiHealth.status === 200 && aiHealth.data?.data?.configured === true, `AI service is configured with ${aiHealth.data?.data?.model}`);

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

  console.log('\n======================================================');
  console.log(`  🏁 E2E Verification Summary: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error('Test run failed with error:', err);
  process.exit(1);
});
