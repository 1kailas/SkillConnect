import { Link } from 'react-router-dom';
import { FiFileText, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';

const Terms = () => {
  const clauses = [
    {
      title: '1. Platform Role & Eligibility',
      body: 'SkillConnect Kerala provides a direct digital marketplace connecting independent skilled workers and employers across Kerala. Users must provide accurate registration details, be at least 18 years old, and maintain one genuine account per role.'
    },
    {
      title: '2. Authentic Credentials & Verification',
      body: 'Workers uploading certificates (such as ITI diplomas, wireman permits, or ANERT credentials) warrant that documents are genuine and belong to them. Falsified submissions result in immediate rejection and account suspension.'
    },
    {
      title: '3. Job Postings, Applications & Fair Wages',
      body: 'Employers agree to publish accurate job descriptions, transparent compensation ranges, and safe work conditions. Workers agree to honor accepted job commitments and communicate schedule changes promptly.'
    },
    {
      title: '4. Respectful Conduct & Reviews',
      body: 'Reviews must reflect genuine working experiences. Harassment, spam, fraudulent applications, or attempts to bypass platform security controls are strictly prohibited.'
    },
    {
      title: '5. Hiring Records, Reviews & Live Location',
      body: 'Hiring records document work relationships on the platform. Reviews may be left only after a completed hiring. Live worker location sharing is opt-in per hiring, visible only to the hiring employer while active, and stops automatically when sharing is switched off or the hiring ends or is cancelled.'
    },
    {
      title: '6. Certificate Privacy & Platform Intervention',
      body: 'Certificate evidence documents are private to the owner and reviewing administrators. The public registry discloses verified certificate details only for exact certificate-number lookups. Administrators may revoke certificates or cancel hirings for fraud, safety, or policy reasons and will provide the required notice where applicable.'
    },
    {
      title: '7. Account Termination & Updates',
      body: 'You may deactivate your account at any time in dashboard Settings. SkillConnect administrators reserve the right to moderate listings, reviews, hiring records, certificates, or accounts that violate these terms.'
    }
  ];

  return (
    <div className="py-10 sm:py-12 min-h-screen">
      <div className="container-custom max-w-4xl">
        <div className="mb-10">
          <span className="badge badge-primary mb-2">Platform Rules</span>
          <h1 className="text-3xl font-heading font-bold text-stone-900 mb-2">Terms &amp; Conditions</h1>
          <p className="text-sm text-stone-600">
            Clear guidelines designed to keep SkillConnect Kerala fair, transparent, and safe for everyone.
          </p>
        </div>

        <div className="card space-y-6 mb-8">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center">
              <FiFileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-heading font-bold text-slate-900">User Agreement</h2>
              <p className="text-xs text-slate-500">Applicable to Workers, Employers, and Visitors</p>
            </div>
          </div>

          <div className="space-y-6">
            {clauses.map((clause) => (
              <div key={clause.title}>
                <h3 className="font-heading font-bold text-slate-900 mb-1.5 flex items-center gap-2">
                  <FiCheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  {clause.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed pl-6">{clause.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="card bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <FiAlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-sm text-amber-900">
              Need clarification or want to report a listing? Our moderation team responds within 24 hours.
            </p>
          </div>
          <div className="flex gap-3 shrink-0">
            <Link to="/privacy" className="btn btn-outline text-sm">Privacy Policy</Link>
            <Link to="/contact" className="btn btn-primary text-sm">Contact Team</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Terms;
