import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiSearch, FiMapPin, FiStar, FiAward, FiArrowRight, FiCheckCircle, FiShield, FiChevronRight
} from 'react-icons/fi';
import api from '../lib/axios';
import { Skeleton } from '../components/LoadingSpinner';

const Home = () => {
  const [heroQuery, setHeroQuery] = useState('');
  const [heroDistrict, setHeroDistrict] = useState('');
  const [certLookupId, setCertLookupId] = useState('');
  const [platformStats, setPlatformStats] = useState(null);
  const [featuredWorkers, setFeaturedWorkers] = useState([]);
  const [workersLoading, setWorkersLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/stats/public')
      .then(({ data }) => setPlatformStats(data.data))
      .catch(() => setPlatformStats(null));

    api.get('/workers', { params: { limit: 4 } })
      .then(({ data }) => setFeaturedWorkers((data.data || []).slice(0, 4)))
      .catch(() => setFeaturedWorkers([]))
      .finally(() => setWorkersLoading(false));
  }, []);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroQuery.trim()) params.append('profession', heroQuery.trim());
    if (heroDistrict) params.append('location', heroDistrict);
    navigate(`/workers?${params.toString()}`);
  };

  const handleCertLookup = (e) => {
    e.preventDefault();
    const cleanId = certLookupId.trim();
    if (!cleanId) return;
    navigate(`/verify-certificate?id=${encodeURIComponent(cleanId)}`);
  };

  const quickProfessions = [
    'Electrician', 'Plumber', 'Carpenter', 'AC Technician', 'Painter', 'Mason', 'Welder'
  ];

  const popularDistricts = [
    'Kochi', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur', 'Kottayam'
  ];

  return (
    <div>
      {/* Hero Directory Section */}
      <section className="bg-white border-b border-stone-200 py-10 lg:py-14">
        <div className="container-custom">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left Column: Search & Intent */}
            <div className="lg:col-span-7 pt-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary-800 mb-3">
                Kerala Skilled Workforce Directory
              </p>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-bold text-stone-900 leading-[1.15] mb-4">
                Hire checked technicians and tradespeople near you.
              </h1>

              <p className="text-base sm:text-lg text-stone-600 leading-relaxed mb-7 max-w-xl">
                Search electricians, plumbers, carpenters, and repair specialists across Kerala. Compare transparent hourly rates, inspect trade permits, and message directly with zero middleman fee.
              </p>

              {/* Primary Directory Search */}
              <form
                onSubmit={handleHeroSearch}
                className="bg-stone-50 p-2 rounded-xl border border-stone-300 mb-6 flex flex-col sm:flex-row gap-2 max-w-2xl focus-within:border-primary-700 focus-within:bg-white transition-colors"
              >
                <div className="flex-1 flex items-center gap-2.5 px-3 py-1.5 min-h-[44px]">
                  <label htmlFor="hero-trade-search" className="sr-only">What trade or skill do you need</label>
                  <FiSearch className="text-stone-500 shrink-0" size={18} aria-hidden="true" />
                  <input
                    id="hero-trade-search"
                    type="text"
                    value={heroQuery}
                    onChange={(e) => setHeroQuery(e.target.value)}
                    placeholder="Try Electrician, Plumber, Carpenter..."
                    className="w-full bg-transparent border-none text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none"
                  />
                </div>

                <div className="sm:w-48 flex items-center gap-2 px-3 py-1.5 min-h-[44px] border-t sm:border-t-0 sm:border-l border-stone-200">
                  <label htmlFor="hero-district-select" className="sr-only">Choose Kerala city</label>
                  <FiMapPin className="text-stone-500 shrink-0" size={16} aria-hidden="true" />
                  <select
                    id="hero-district-select"
                    value={heroDistrict}
                    onChange={(e) => setHeroDistrict(e.target.value)}
                    className="w-full bg-transparent border-none text-base sm:text-sm text-stone-800 focus:outline-none cursor-pointer"
                  >
                    <option value="">All Kerala</option>
                    {popularDistricts.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="btn btn-accent px-5 whitespace-nowrap"
                >
                  Find Workers
                </button>
              </form>

              {/* Quick Trade Browse */}
              <div className="mb-8">
                <p className="text-xs font-medium text-stone-500 mb-2">Common trades:</p>
                <div className="flex items-center gap-2 flex-wrap">
                  {quickProfessions.map((prof) => (
                    <Link
                      key={prof}
                      to={`/workers?profession=${encodeURIComponent(prof)}`}
                      className="px-3 py-1.5 bg-white hover:bg-stone-100 text-stone-700 hover:text-stone-900 rounded-lg border border-stone-200 text-xs font-medium transition-colors"
                    >
                      {prof}
                    </Link>
                  ))}
                </div>
              </div>

              {/* Secondary Entry Points */}
              <div className="pt-5 border-t border-stone-200 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
                <Link
                  to="/jobs"
                  className="inline-flex items-center gap-1.5 font-semibold text-primary-800 hover:text-primary-900 hover:underline"
                >
                  Looking for work? Browse open jobs <FiArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/auth/signup"
                  className="inline-flex items-center gap-1.5 font-medium text-stone-700 hover:text-stone-900 hover:underline"
                >
                  Post a requirement free <FiArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Right Column: Live Verified Workers Preview */}
            <div className="lg:col-span-5">
              <div className="bg-stone-50 rounded-xl border border-stone-200 p-4 sm:p-5">
                <div className="flex items-center justify-between mb-3.5">
                  <div>
                    <h2 className="text-sm font-heading font-bold text-stone-900">
                      Available Professionals
                    </h2>
                    <p className="text-xs text-stone-500">Real listed workers in Kerala</p>
                  </div>
                  <Link
                    to="/workers"
                    className="text-xs font-semibold text-primary-800 hover:underline inline-flex items-center gap-1"
                  >
                    See all <FiChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {workersLoading ? (
                  <div className="space-y-2.5">
                    {Array.from({ length: 3 }, (_, i) => (
                      <div key={i} className="bg-white rounded-lg border border-stone-200 p-3 flex items-center gap-3">
                        <Skeleton variant="avatar" className="w-10 h-10" />
                        <div className="flex-1 space-y-1.5">
                          <Skeleton variant="text" className="w-1/2" />
                          <Skeleton variant="text" className="w-1/3 h-3" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : featuredWorkers.length > 0 ? (
                  <div className="space-y-2.5">
                    {featuredWorkers.map((worker) => {
                      const ratingVal = typeof worker.rating === 'object' && worker.rating !== null
                        ? (worker.rating.average || 0)
                        : (Number(worker.rating) || 0);
                      return (
                        <Link
                          key={worker._id}
                          to={`/workers/${worker._id}`}
                          className="flex items-center justify-between gap-3 bg-white hover:border-primary-600 rounded-lg border border-stone-200 p-3 transition-colors group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-lg bg-primary-50 text-primary-800 border border-primary-200 flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden">
                              {worker.avatar ? (
                                <img src={worker.avatar} alt={worker.name} className="w-full h-full object-cover" />
                              ) : (
                                worker.name?.charAt(0).toUpperCase() || 'W'
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-sm text-stone-900 truncate group-hover:text-primary-800">
                                  {worker.name}
                                </span>
                                {worker.isVerified && (
                                  <FiAward className="w-3.5 h-3.5 text-emerald-700 shrink-0" title="Verified certificate" aria-label="Verified" />
                                )}
                              </div>
                              <p className="text-xs text-stone-500 truncate">
                                {worker.profession} · {worker.location?.city || 'Kerala'}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0 tabular-nums">
                            <div className="text-sm font-semibold text-stone-900">
                              ₹{worker.hourlyRate || 350}/hr
                            </div>
                            <div className="text-xs text-stone-500 flex items-center justify-end gap-1">
                              <FiStar className="w-3 h-3 text-amber-500 fill-amber-400" aria-hidden="true" />
                              <span>{Number(ratingVal).toFixed(1)}</span>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-white rounded-lg border border-stone-200 p-4 text-center text-xs text-stone-600">
                    <Link to="/workers" className="text-primary-800 font-semibold hover:underline">
                      Browse verified workers across Kerala
                    </Link>
                  </div>
                )}

                <div className="mt-3 pt-3 border-t border-stone-200 flex items-center justify-between text-xs text-stone-600">
                  <span className="flex items-center gap-1.5">
                    <FiMapPin className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                    Kochi, Trivandrum, Kozhikode &amp; more
                  </span>
                  <Link to="/workers" className="font-semibold text-stone-900 hover:text-primary-800">
                    Open map view →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Plain Platform Proof Strip */}
      <section className="bg-[#f7f7f5] border-b border-stone-200 py-8">
        <div className="container-custom">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 tabular-nums">
            <div>
              <p className="text-2xl sm:text-3xl font-heading font-bold text-stone-900">
                {platformStats ? platformStats.workers.toLocaleString('en-IN') : '—'}
              </p>
              <p className="text-xs sm:text-sm text-stone-600 mt-0.5">Listed skilled workers</p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-heading font-bold text-stone-900">
                {platformStats ? platformStats.employers.toLocaleString('en-IN') : '—'}
              </p>
              <p className="text-xs sm:text-sm text-stone-600 mt-0.5">Registered employers</p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-heading font-bold text-stone-900">
                {platformStats ? platformStats.completedJobs.toLocaleString('en-IN') : '—'}
              </p>
              <p className="text-xs sm:text-sm text-stone-600 mt-0.5">Completed engagements</p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-heading font-bold text-stone-900">
                {platformStats ? `${platformStats.averageRating.toFixed(1)} / 5` : '—'}
              </p>
              <p className="text-xs sm:text-sm text-stone-600 mt-0.5">Average job rating</p>
            </div>
          </div>
        </div>
      </section>

      {/* Two Clear Workflows: Employers vs Workers */}
      <section className="py-14">
        <div className="container-custom">
          <div className="max-w-2xl mb-8">
            <h2 className="text-2xl sm:text-3xl font-heading font-bold text-stone-900 mb-2">
              Straightforward hiring for both sides
            </h2>
            <p className="text-stone-600">
              No recruitment brokers or hidden commissions. Agree directly on scope, schedule, and wage.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="card flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-heading font-bold text-stone-900 mb-4 pb-3 border-b border-stone-200">
                  For Homeowners &amp; Contractors
                </h3>
                <ol className="space-y-4 text-sm text-stone-700 mb-6">
                  <li className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-md bg-stone-100 border border-stone-200 text-stone-800 font-semibold text-xs flex items-center justify-center shrink-0 tabular-nums">1</span>
                    <span><strong>Search by trade and city</strong> — compare real hourly rates, years of work, and reviews from completed jobs.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-md bg-stone-100 border border-stone-200 text-stone-800 font-semibold text-xs flex items-center justify-center shrink-0 tabular-nums">2</span>
                    <span><strong>Check certificates before hiring</strong> — look for verified ITI, Wireman, or ANERT permits on profiles.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-md bg-stone-100 border border-stone-200 text-stone-800 font-semibold text-xs flex items-center justify-center shrink-0 tabular-nums">3</span>
                    <span><strong>Message directly or post a job</strong> — receive applications from nearby specialists and hire at transparent rates.</span>
                  </li>
                </ol>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link to="/workers" className="btn btn-primary btn-sm">Browse Workers</Link>
                <Link to="/auth/signup?role=employer" className="btn btn-outline btn-sm">Post a Job</Link>
              </div>
            </div>

            <div className="card flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-heading font-bold text-stone-900 mb-4 pb-3 border-b border-stone-200">
                  For Skilled Workers &amp; Technicians
                </h3>
                <ol className="space-y-4 text-sm text-stone-700 mb-6">
                  <li className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-md bg-stone-100 border border-stone-200 text-stone-800 font-semibold text-xs flex items-center justify-center shrink-0 tabular-nums">1</span>
                    <span><strong>List your trade and rate</strong> — set your own hourly wages, preferred towns, and past work photos.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-md bg-stone-100 border border-stone-200 text-stone-800 font-semibold text-xs flex items-center justify-center shrink-0 tabular-nums">2</span>
                    <span><strong>Upload trade licenses once</strong> — get a verified badge employers can check publicly with a certificate ID.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-md bg-stone-100 border border-stone-200 text-stone-800 font-semibold text-xs flex items-center justify-center shrink-0 tabular-nums">3</span>
                    <span><strong>Keep 100% of what you earn</strong> — respond to local openings and receive direct client messages with zero commission.</span>
                  </li>
                </ol>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link to="/jobs" className="btn btn-primary btn-sm">Find Open Work</Link>
                <Link to="/auth/signup?role=worker" className="btn btn-outline btn-sm">Create Worker Profile</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Practical Certificate Check Tool */}
      <section className="py-12 bg-white border-t border-stone-200">
        <div className="container-custom">
          <div className="bg-stone-50 rounded-xl border border-stone-200 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 text-primary-800 font-semibold text-xs uppercase tracking-wider mb-2">
                <FiShield className="w-4 h-4" aria-hidden="true" />
                <span>Credential Registry</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-heading font-bold text-stone-900 mb-2">
                Verify a worker&apos;s certificate ID
              </h2>
              <p className="text-sm text-stone-600">
                Before starting electrical, plumbing, or solar installation work, verify whether a worker&apos;s license or ITI certificate is reviewed and active on SkillConnect.
              </p>
            </div>

            <form onSubmit={handleCertLookup} className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto lg:min-w-[400px]">
              <label htmlFor="home-cert-id" className="sr-only">Certificate ID</label>
              <input
                id="home-cert-id"
                type="text"
                value={certLookupId}
                onChange={(e) => setCertLookupId(e.target.value)}
                placeholder="Enter Certificate ID..."
                className="input flex-1"
              />
              <button type="submit" className="btn btn-primary shrink-0">
                Check ID
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* District Coverage & Direct CTA */}
      <section className="py-12 bg-[#f7f7f5] border-t border-stone-200">
        <div className="container-custom flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="text-xl font-heading font-bold text-stone-900 mb-1.5">
              Ready to get started?
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-sm text-stone-600">
              <span className="inline-flex items-center gap-1.5">
                <FiCheckCircle className="w-4 h-4 text-primary-700" aria-hidden="true" />
                Free for workers &amp; employers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FiCheckCircle className="w-4 h-4 text-primary-700" aria-hidden="true" />
                Active across all Kerala districts
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link to="/workers" className="btn btn-secondary">
              Search Workers
            </Link>
            <Link to="/auth/signup" className="btn btn-primary">
              Create Free Account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
