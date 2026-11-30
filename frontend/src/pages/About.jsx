import { useState, useEffect } from 'react';
import { FiMapPin, FiCheckCircle } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import api from '../lib/axios';

const About = () => {
  const [platformStats, setPlatformStats] = useState(null);

  useEffect(() => {
    api.get('/stats/public')
      .then(({ data }) => setPlatformStats(data.data))
      .catch(() => setPlatformStats(null));
  }, []);

  return (
    <div className="py-10 sm:py-12">
      <div className="container-custom max-w-5xl">
        <div className="mb-10">
          <h1 className="text-3xl sm:text-4xl font-heading font-bold text-stone-900 mb-3">
            About SkillConnect Kerala
          </h1>
          <p className="text-base sm:text-lg text-stone-600 max-w-3xl leading-relaxed">
            A direct hiring directory built for Kerala&apos;s skilled trades — helping workers earn fair wages without middlemen and helping clients hire verified technicians with confidence.
          </p>
        </div>

        {/* Metrics Strip */}
        <div className="card mb-10 grid grid-cols-1 sm:grid-cols-3 gap-6 tabular-nums">
          <div>
            <div className="text-3xl font-heading font-bold text-stone-900">
              {platformStats ? platformStats.workers.toLocaleString('en-IN') : '—'}
            </div>
            <div className="text-sm text-stone-600 mt-0.5">Skilled workers listed</div>
          </div>
          <div>
            <div className="text-3xl font-heading font-bold text-stone-900">
              {platformStats ? platformStats.employers.toLocaleString('en-IN') : '—'}
            </div>
            <div className="text-sm text-stone-600 mt-0.5">Registered employers</div>
          </div>
          <div>
            <div className="text-3xl font-heading font-bold text-stone-900">
              {platformStats ? platformStats.completedJobs.toLocaleString('en-IN') : '—'}
            </div>
            <div className="text-sm text-stone-600 mt-0.5">Jobs completed</div>
          </div>
        </div>

        {/* Story + Regional Commitments */}
        <div className="grid md:grid-cols-12 gap-8 items-start mb-12">
          <div className="md:col-span-7 space-y-4 text-sm sm:text-base text-stone-700 leading-relaxed">
            <h2 className="text-2xl font-heading font-bold text-stone-900 mb-2">Why we built this</h2>
            <p>
              Across Kerala&apos;s towns and Tier 2 &amp; 3 cities, experienced electricians, plumbers, carpenters, welders, and masons rely heavily on word of mouth or informal intermediaries that take significant cuts from daily pay.
            </p>
            <p>
              At the same time, homeowners and facility managers struggle to check whether a technician actually holds a valid Wireman Permit or ITI certificate, or to compare standard hourly rates upfront.
            </p>
            <p>
              SkillConnect solves both problems in one transparent directory: workers present verified licenses, real project photos, and client reviews directly, while employers contact them straight through built-in messaging.
            </p>
          </div>

          <div className="md:col-span-5 card bg-white p-6 space-y-4">
            <h3 className="text-base font-heading font-bold text-stone-900">Core Principles</h3>
            <ul className="space-y-3 text-sm text-stone-700">
              <li className="flex items-start gap-2.5">
                <FiCheckCircle className="w-4 h-4 text-primary-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Direct employer-to-worker connection without commission cuts</span>
              </li>
              <li className="flex items-start gap-2.5">
                <FiCheckCircle className="w-4 h-4 text-primary-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Publicly checkable ITI and trade license numbers</span>
              </li>
              <li className="flex items-start gap-2.5">
                <FiCheckCircle className="w-4 h-4 text-primary-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>District-level search spanning smaller towns across Kerala</span>
              </li>
            </ul>
            <div className="pt-3 border-t border-stone-200 flex items-center gap-2 text-xs text-stone-500">
              <FiMapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kochi · Thiruvananthapuram · Kozhikode · Thrissur · Kottayam</span>
            </div>
          </div>
        </div>

        {/* Direct CTA */}
        <div className="card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-heading font-bold text-stone-900 mb-1">Join SkillConnect Kerala</h2>
            <p className="text-sm text-stone-600">Create a profile as a skilled worker or start hiring locally today.</p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/auth/signup?role=worker" className="btn btn-primary btn-sm">Join as Worker</Link>
            <Link to="/auth/signup?role=employer" className="btn btn-outline btn-sm">Join as Employer</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default About;
