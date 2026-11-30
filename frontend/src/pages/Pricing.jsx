import { FiCheck } from 'react-icons/fi';
import { Link } from 'react-router-dom';

const Pricing = () => {
  const plans = [
    {
      name: 'Worker — Free',
      price: '₹0',
      period: 'Free',
      description: 'Everything needed to find work and build trust.',
      features: [
        'Public worker profile and work portfolio',
        'Unlimited job applications',
        'Upload ITI / trade certificates for verification',
        'Direct messaging with employers',
        'Verified client reviews and ratings',
        'Smart role and rate suggestions',
      ],
      cta: 'Create Worker Account',
      link: '/auth/signup?role=worker',
      highlight: false,
      disabled: false,
    },
    {
      name: 'Employer — Free',
      price: '₹0',
      period: 'Free',
      description: 'Everything needed to hire skilled technicians in Kerala.',
      features: [
        'Post unlimited job requirements',
        'Search workers by trade, city, and rating',
        'Interactive Kerala map worker lookup',
        'Review applications and manage hires',
        'Direct messaging with applicants',
        'Public certificate ID verification lookup',
      ],
      cta: 'Create Employer Account',
      link: '/auth/signup?role=employer',
      highlight: true,
      badge: 'Recommended',
      disabled: false,
    },
    {
      name: 'Worker — Priority',
      price: 'Upcoming',
      period: '',
      description: 'Optional visibility boost planned for busy districts.',
      features: [
        'Everything included in Worker Free',
        'Highlighted placement in district search',
        'Featured profile tag',
        'Instant alerts for nearby urgent jobs',
        'Extended profile insights',
      ],
      cta: 'Coming Soon',
      link: null,
      highlight: false,
      disabled: true,
    },
  ];

  const faqs = [
    { q: 'Is SkillConnect really free right now?', a: 'Yes. Both workers and employers can register, post jobs, search profiles, verify certificates, and message directly at zero cost.' },
    { q: 'Do workers pay commission on completed work?', a: 'No. Workers agree on rates directly with clients and keep 100% of their earnings.' },
    { q: 'Are there limits on job postings?', a: 'Employers can publish requirements and review incoming applicants without subscription fees.' },
    { q: 'Will core hiring stay free when Priority launches?', a: 'Yes. Standard profiles, job applications, messaging, and employer hiring tools remain free.' },
  ];

  return (
    <div className="py-10 sm:py-12">
      <div className="container-custom">
        <div className="max-w-2xl mb-10">
          <h1 className="text-3xl sm:text-4xl font-heading font-bold text-stone-900 mb-3">
            Simple, Transparent Pricing
          </h1>
          <p className="text-base sm:text-lg text-stone-600">
            Core hiring and job search tools are free for both skilled workers and employers — with zero commission on wages.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-14">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`card flex flex-col justify-between ${
                plan.highlight ? 'border-primary-600 ring-1 ring-primary-600' : ''
              } ${plan.disabled ? 'bg-stone-50 opacity-85' : ''}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h2 className="text-lg font-heading font-bold text-stone-900">{plan.name}</h2>
                  {plan.badge && (
                    <span className="badge badge-primary">{plan.badge}</span>
                  )}
                </div>
                <p className="text-sm text-stone-600 mb-5">{plan.description}</p>

                <div className="pb-5 mb-5 border-b border-stone-200 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-3xl font-heading font-bold text-stone-900">{plan.price}</span>
                  {plan.period && <span className="text-sm text-stone-500">{plan.period}</span>}
                </div>

                <ul className="space-y-2.5 mb-8">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-sm text-stone-700">
                      <FiCheck className="w-4 h-4 text-primary-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {plan.disabled ? (
                <button type="button" disabled className="btn btn-outline w-full">
                  {plan.cta}
                </button>
              ) : (
                <Link
                  to={plan.link}
                  className={`btn w-full ${plan.highlight ? 'btn-primary' : 'btn-outline'}`}
                >
                  {plan.cta}
                </Link>
              )}
            </div>
          ))}
        </div>

        {/* Concise FAQ */}
        <div className="mb-12">
          <h2 className="text-2xl font-heading font-bold text-stone-900 mb-6">Common Questions</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {faqs.map((faq) => (
              <div key={faq.q} className="card">
                <h3 className="font-heading font-semibold text-stone-900 mb-1.5 text-base">{faq.q}</h3>
                <p className="text-sm text-stone-600 leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Support Strip */}
        <div className="card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-heading font-bold text-stone-900 mb-1">Need help setting up company hiring?</h2>
            <p className="text-sm text-stone-600">Contact our team for bulk onboarding or credential questions.</p>
          </div>
          <Link to="/contact" className="btn btn-secondary shrink-0">Contact Support</Link>
        </div>
      </div>
    </div>
  );
};

export default Pricing;
