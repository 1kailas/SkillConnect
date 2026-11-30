import { Link } from 'react-router-dom';
import { FiShield, FiLock, FiEye, FiMail } from 'react-icons/fi';

const PrivacyPolicy = () => {
  const sections = [
    {
      icon: FiEye,
      title: '1. Information We Collect',
      items: [
        'Account information such as your full name, email address, 10-digit phone number, and role (worker or employer).',
        'Profile details you choose to share, including profession, skills, hourly rates, work experience, portfolio photos, company details, and location.',
        'Verification documents such as trade certificates (ITI, Kerala Electrical Inspectorate, ANERT) uploaded for badge approval.',
        'Platform communications including job applications, direct messages, contact inquiries, and reviews.'
      ]
    },
    {
      icon: FiShield,
      title: '2. How We Use Your Data',
      items: [
        'To connect verified skilled workers with employers across Kerala’s Tier 2 and Tier 3 cities without middlemen.',
        'To verify trade credentials and display trust badges on worker profiles and public certificate verification lookups.',
        'To power real-time messaging, job application updates, notifications, and optional profile suggestions.',
        'To prevent spam, enforce platform safety limits, and respond to support inquiries.'
      ]
    },
    {
      icon: FiLock,
      title: '3. Data Protection & Your Controls',
      items: [
        'Passwords are encrypted using bcrypt hashing and sessions are authenticated via signed JSON Web Tokens (JWT).',
        'You can update your profile, notification preferences, privacy visibility, or deactivate your account anytime from dashboard Settings.',
        'Certificate files and portfolio images are served safely and never sold to third-party advertisers.'
      ]
    },
    {
      icon: FiLock,
      title: '4. Certificates, Hiring Records & Reviews',
      items: [
        'Certificate documents are stored privately and are visible only to the certificate owner and platform administrators reviewing them. They are not public downloads.',
        'The public certificate registry shows details only for administrator-verified certificates and only when someone enters the exact certificate number. Pending, rejected, revoked, unknown, or partial numbers are not listed.',
        'Hiring records connect an employer and worker for platform operation, dispute handling, notifications, and optional review eligibility. Reviews can be created only after a completed hiring.',
        'Administrators may cancel hirings or revoke certificates for policy, fraud, or safety reasons. Where required, affected users receive a notice with the reason.'
      ]
    },
    {
      icon: FiEye,
      title: '5. Live Location Sharing',
      items: [
        'Live location sharing is opt-in for each active hiring. It is never switched on globally or by default.',
        'Only the employer involved in that hiring can see the shared live position, and only while the hiring is active.',
        'Sharing stops automatically when the hiring is completed or cancelled. Stored live location and trail data are deleted when sharing is switched off or the hiring ends.'
      ]
    },
    {
      icon: FiMail,
      title: '6. Retention & Privacy Requests',
      items: [
        'Account, hiring, review, notification, and certificate records are retained while needed to operate the marketplace, meet legal obligations, resolve disputes, and enforce platform safety.',
        'To request access, correction, deletion, or account closure, use the existing Contact page. Certificate evidence deletion can be requested there as well, subject to records we must retain for fraud prevention or legal reasons.'
      ]
    }
  ];

  return (
    <div className="py-10 sm:py-12 min-h-screen">
      <div className="container-custom max-w-4xl">
        <div className="mb-10">
          <span className="badge badge-primary mb-2">Legal &amp; Privacy</span>
          <h1 className="text-3xl font-heading font-bold text-stone-900 mb-2">Privacy Policy</h1>
          <p className="text-sm text-stone-600">
            Last updated: {new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} · SkillConnect Kerala
          </p>
        </div>

        <div className="space-y-5">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <div key={section.title} className="card">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-stone-100 text-primary-700 flex items-center justify-center">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h2 className="text-lg font-heading font-bold text-stone-900">{section.title}</h2>
                </div>
                <ul className="space-y-2 text-stone-600 text-sm leading-relaxed list-disc list-inside">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            );
          })}

          <div className="card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-heading font-bold text-stone-900 mb-1 flex items-center gap-2">
                <FiMail className="text-primary-700" aria-hidden="true" /> Questions about your privacy?
              </h3>
              <p className="text-sm text-stone-600">
                Reach out to our Kerala support team for data or account assistance.
              </p>
            </div>
            <Link to="/contact" className="btn btn-primary btn-sm shrink-0">
              Contact Support
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
