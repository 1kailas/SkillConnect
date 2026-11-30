import {
  FiAward, FiMapPin, FiStar, FiShield, FiMessageSquare, FiCheckCircle,
  FiDollarSign, FiBriefcase, FiUsers, FiArrowRight
} from 'react-icons/fi';
import { Link } from 'react-router-dom';

const Features = () => {
  const pillars = [
    {
      icon: FiAward,
      title: 'Public Certificate Verification',
      description: 'Workers upload ITI diplomas, KSEB Wireman Permits, and ANERT certifications for review. Employers can check any certificate ID publicly before starting work.',
    },
    {
      icon: FiMapPin,
      title: 'City & Map Directory',
      description: 'Find available electricians, plumbers, carpenters, and technicians in Kochi, Thiruvananthapuram, Kozhikode, Thrissur, Kottayam, and nearby towns.',
    },
    {
      icon: FiMessageSquare,
      title: 'Direct Messaging',
      description: 'Discuss project scope, schedules, and site requirements directly inside the platform without routing through labour contractors or agents.',
    },
    {
      icon: FiStar,
      title: 'Completed-Job Reviews',
      description: 'Clients review workers after real engagements so consistent craft quality stays visible across searches.',
    },
    {
      icon: FiDollarSign,
      title: 'Zero Commission on Wages',
      description: 'Workers keep 100% of their agreed hourly or project pay. Rates and expected pay ranges are shown clearly upfront.',
    },
    {
      icon: FiShield,
      title: 'Structured Profiles & Portfolios',
      description: 'Tradespeople document years of experience, work photos, availability hours, and verified licenses in one linkable profile.',
    },
  ];

  const workerChecklist = [
    'Create a detailed profile with your trade, hourly rate, and city',
    'Upload trade licenses once to earn a verified badge',
    'Showcase past installation and repair photos in your portfolio',
    'Apply directly to local openings and receive direct client messages',
    'Keep 100% of your pay with zero platform cut',
  ];

  const employerChecklist = [
    'Browse worker profiles by trade, Kerala city, rating, and hourly rate',
    'Check verified certificate IDs directly on SkillConnect',
    'Post openings with clear budgets and schedules to receive applications',
    'Shortlist applicants, message directly, and track active hires in one workspace',
    'Review completed work to help reliable workers stand out',
  ];

  return (
    <div className="py-10 sm:py-12">
      <div className="container-custom">
        {/* Header */}
        <div className="max-w-2xl mb-10">
          <h1 className="text-3xl sm:text-4xl font-heading font-bold text-stone-900 mb-3">
            How SkillConnect Works
          </h1>
          <p className="text-base sm:text-lg text-stone-600 leading-relaxed">
            Built to make hiring skilled tradespeople in Kerala direct, transparent, and verifiable for both homeowners and contractors.
          </p>
        </div>

        {/* Core Capabilities */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 mb-14">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="card p-6">
                <div className="w-10 h-10 rounded-lg bg-stone-100 border border-stone-200 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-primary-700" aria-hidden="true" />
                </div>
                <h2 className="text-base font-heading font-bold text-stone-900 mb-1.5">{item.title}</h2>
                <p className="text-sm text-stone-600 leading-relaxed">{item.description}</p>
              </div>
            );
          })}
        </div>

        {/* Side-by-Side Comparison */}
        <div className="grid lg:grid-cols-2 gap-6 mb-14">
          <div className="card p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5 text-primary-800 font-semibold text-sm mb-2">
                <FiUsers className="w-4 h-4" aria-hidden="true" />
                <span>For Skilled Workers</span>
              </div>
              <h2 className="text-2xl font-heading font-bold text-stone-900 mb-5">Build direct local demand</h2>
              <ul className="space-y-3 mb-8">
                {workerChecklist.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm text-stone-700">
                    <FiCheckCircle className="w-4 h-4 text-primary-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link to="/auth/signup?role=worker" className="btn btn-primary w-full sm:w-fit">
              Register as a Worker <FiArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="card p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5 text-secondary-700 font-semibold text-sm mb-2">
                <FiBriefcase className="w-4 h-4" aria-hidden="true" />
                <span>For Employers &amp; Homeowners</span>
              </div>
              <h2 className="text-2xl font-heading font-bold text-stone-900 mb-5">Hire with documented proof</h2>
              <ul className="space-y-3 mb-8">
                {employerChecklist.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm text-stone-700">
                    <FiCheckCircle className="w-4 h-4 text-secondary-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link to="/auth/signup?role=employer" className="btn btn-accent w-full sm:w-fit">
              Register as an Employer <FiArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Quiet Closing Bar */}
        <div className="bg-white rounded-xl border border-stone-200 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-heading font-bold text-stone-900 mb-1">Start using SkillConnect today</h2>
            <p className="text-sm text-stone-600">Browse public profiles and open jobs right away, or create a free account.</p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/workers" className="btn btn-outline">Browse Workers</Link>
            <Link to="/auth/signup" className="btn btn-primary">Create Account</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Features;
