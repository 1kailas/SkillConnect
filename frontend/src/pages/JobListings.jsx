import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiSearch, FiMapPin, FiDollarSign, FiBriefcase, FiClock, FiUsers } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../lib/axios';
import { Skeleton } from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

const JobListings = () => {
  const [searchParams] = useSearchParams();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || searchParams.get('profession') || '',
    location: searchParams.get('location') || searchParams.get('city') || searchParams.get('district') || '',
    type: searchParams.get('type') || '',
    sortBy: '-createdAt'
  });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });

  const categories = ['All', 'Electrical', 'Plumbing', 'Carpentry', 'Masonry', 'Painting', 'Welding', 'Construction', 'Landscaping', 'Cleaning', 'Other'];
  const locations = ['All', 'Kochi', 'Thiruvananthapuram', 'Kozhikode', 'Kottayam', 'Alappuzha', 'Kollam', 'Thrissur'];
  const jobTypes = ['All', 'Full Time', 'Part Time', 'Contract', 'Temporary'];
  const sortOptions = [
    { value: '-createdAt', label: 'Most Recent' },
    { value: '-salary.max', label: 'Salary: High to Low' },
    { value: 'salary.min', label: 'Salary: Low to High' }
  ];

  useEffect(() => {
    const cat = searchParams.get('category') || searchParams.get('profession');
    const loc = searchParams.get('location') || searchParams.get('city') || searchParams.get('district');
    const srch = searchParams.get('search');
    const typ = searchParams.get('type');
    if (cat || loc || srch || typ) {
      const updated = {
        search: srch ?? '',
        category: cat ?? '',
        location: loc ?? '',
        type: typ ?? '',
        sortBy: filters.sortBy
      };
      setFilters(updated);
      setPagination(prev => ({ ...prev, page: 1 }));
      fetchJobs(updated, 1);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchJobs(filters, pagination.page);
  }, [filters.sortBy, pagination.page]);

  const fetchJobs = async (customFilters = null, customPage = null) => {
    try {
      setLoading(true);
      setError(null);
      const activeFilters = customFilters || filters;
      const activePage = customPage || pagination.page;

      const params = {
        page: activePage,
        limit: 10,
        sortBy: activeFilters.sortBy
      };

      if (activeFilters.search) params.search = activeFilters.search;
      if (activeFilters.category && activeFilters.category !== 'All') params.category = activeFilters.category;
      if (activeFilters.location && activeFilters.location !== 'All') params.city = activeFilters.location;
      if (activeFilters.type && activeFilters.type !== 'All') params.type = activeFilters.type;

      const { data } = await api.get('/jobs', { params });
      setJobs(data.data || []);
      setPagination(prev => ({
        ...prev,
        page: activePage,
        pages: data.pages || 1,
        total: data.total || 0
      }));
    } catch (err) {
      console.error('Error fetching jobs:', err);
      setError('Failed to load jobs. Please try again.');
      toast.error('Failed to load jobs');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setPagination(prev => ({ ...prev, page: 1 }));
    fetchJobs(null, 1);
  };

  const applyImmediate = (key, value) => {
    const cleanVal = value === 'All' ? '' : value;
    const next = { ...filters, [key]: cleanVal };
    setFilters(next);
    if (key !== 'sortBy') {
      setPagination(prev => ({ ...prev, page: 1 }));
      fetchJobs(next, 1);
    }
  };

  const clearFilters = () => {
    const defaultFilters = { search: '', category: '', location: '', type: '', sortBy: '-createdAt' };
    setFilters(defaultFilters);
    fetchJobs(defaultFilters, 1);
  };

  const formatSalary = (salary) => {
    if (!salary) return 'Negotiable';
    if (typeof salary === 'object') {
      const { min, max, amount, type } = salary;
      const salaryType = type ? `/${type}` : '';
      if (min && max && min !== max) return `₹${min.toLocaleString()} – ₹${max.toLocaleString()}${salaryType}`;
      if (min || amount) return `₹${(min || amount).toLocaleString()}${salaryType}`;
      return 'Negotiable';
    }
    return `₹${salary.toLocaleString()}`;
  };

  const getTimeAgo = (dateString) => {
    if (!dateString) return 'Recently';
    const diffDays = Math.floor((new Date() - new Date(dateString)) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return `${Math.floor(diffDays / 30)} months ago`;
  };

  const hasActiveFilters = Boolean(filters.search || filters.category || filters.location || filters.type);

  return (
    <div className="py-8 sm:py-10 min-h-screen">
      <div className="container-custom">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-stone-900 mb-1">
            Open Jobs Across Kerala
          </h1>
          <p className="text-stone-600 text-sm sm:text-base">
            Direct openings from homeowners, facility managers, and contractors. Apply with your worker profile.
          </p>
        </div>

        {/* Straightforward Visible Filter Bar */}
        <div className="card mb-6 space-y-4">
          <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5">
              <label htmlFor="jobs-search-input" className="label text-xs">Search jobs or skills</label>
              <div className="relative">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" aria-hidden="true" />
                <input
                  id="jobs-search-input"
                  type="text"
                  placeholder="Title, trade, or location..."
                  value={filters.search}
                  onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                  className="input pl-10"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="jobs-filter-category" className="label text-xs">Category</label>
              <select
                id="jobs-filter-category"
                value={filters.category || 'All'}
                onChange={(e) => applyImmediate('category', e.target.value)}
                className="input"
              >
                {categories.map(cat => <option key={cat} value={cat}>{cat === 'All' ? 'All Categories' : cat}</option>)}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="jobs-filter-location" className="label text-xs">City</label>
              <select
                id="jobs-filter-location"
                value={filters.location || 'All'}
                onChange={(e) => applyImmediate('location', e.target.value)}
                className="input"
              >
                {locations.map(loc => <option key={loc} value={loc}>{loc === 'All' ? 'All Cities' : loc}</option>)}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="jobs-filter-type" className="label text-xs">Job Type</label>
              <select
                id="jobs-filter-type"
                value={filters.type || 'All'}
                onChange={(e) => applyImmediate('type', e.target.value)}
                className="input"
              >
                {jobTypes.map(type => <option key={type} value={type}>{type === 'All' ? 'All Types' : type}</option>)}
              </select>
            </div>

            <div className="md:col-span-1">
              <button type="submit" className="btn btn-primary w-full">
                Find
              </button>
            </div>
          </form>

          {hasActiveFilters && (
            <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
              <span className="text-stone-500">Filters active</span>
              <button type="button" onClick={clearFilters} className="font-semibold text-primary-800 hover:underline">
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {/* Results Count + Sort */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <p className="text-stone-700 text-sm font-medium tabular-nums">
            {loading ? 'Loading openings...' : `${pagination.total} job${pagination.total === 1 ? '' : 's'} found`}
          </p>
          <div className="flex items-center gap-2">
            <label htmlFor="jobs-sort-select" className="text-xs text-stone-600 font-medium">Sort:</label>
            <select
              id="jobs-sort-select"
              value={filters.sortBy}
              onChange={(e) => applyImmediate('sortBy', e.target.value)}
              className="input w-auto py-1.5 min-h-[36px] text-xs font-medium"
            >
              {sortOptions.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Listings */}
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="card p-5 space-y-3">
                <div className="flex gap-2">
                  <Skeleton variant="button" className="h-5 w-20" />
                  <Skeleton variant="button" className="h-5 w-24" />
                </div>
                <Skeleton variant="title" className="h-5 w-2/3" />
                <Skeleton variant="text" className="w-full" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="card text-center py-12">
            <p className="text-rose-700 mb-4">{error}</p>
            <button type="button" onClick={() => fetchJobs()} className="btn btn-primary btn-sm">Try Again</button>
          </div>
        ) : jobs.length === 0 ? (
          <EmptyState
            icon={FiBriefcase}
            title="No matching jobs found"
            description="Try adjusting your category, city, or search text to view more openings."
            action={clearFilters}
            actionLabel="Clear Filters"
          />
        ) : (
          <>
            <div className="space-y-3">
              {jobs.map((job, index) => (
                <Link
                  key={job._id || index}
                  to={`/jobs/${job._id}`}
                  className="card hover:border-stone-400 transition-colors block group p-5"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="badge badge-primary capitalize">{job.category}</span>
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-stone-100 text-stone-700 capitalize">
                          {(job.jobType || job.type || 'full-time').replace(/-/g, ' ')}
                        </span>
                        {(job.urgency === 'urgent' || job.status === 'urgent') && (
                          <span className="badge badge-error">Urgent</span>
                        )}
                      </div>

                      <h2 className="text-lg font-heading font-bold text-stone-900 mb-1.5 group-hover:text-primary-800 transition-colors">
                        {job.title}
                      </h2>

                      <p className="text-sm text-stone-600 mb-3 line-clamp-2">{job.description}</p>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-stone-600">
                        <span className="flex items-center gap-1.5">
                          <FiBriefcase className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                          {job.employer?.companyName || job.company || 'Employer'}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <FiMapPin className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                          {job.location?.city || job.location || 'Kerala'}
                        </span>
                        <span className="flex items-center gap-1 font-semibold text-stone-900 tabular-nums">
                          <FiDollarSign className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          {formatSalary(job.salary || job.budget)}
                        </span>
                        <span className="flex items-center gap-1.5 text-stone-500">
                          <FiClock className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                          {getTimeAgo(job.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex sm:flex-row lg:flex-col items-center lg:items-end justify-between gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-stone-200 lg:pl-6 shrink-0 lg:w-44">
                      <div className="flex items-center gap-1.5 text-stone-700 text-xs tabular-nums">
                        <FiUsers className="w-4 h-4 text-stone-400" aria-hidden="true" />
                        <span className="font-bold text-stone-900 text-base">{job.applicants?.length || 0}</span>
                        <span>applicant{(job.applicants?.length || 0) === 1 ? '' : 's'}</span>
                      </div>
                      <span className="btn btn-primary btn-sm whitespace-nowrap">
                        View details
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {pagination.pages > 1 && (
              <div className="flex items-center justify-center gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => setPagination(prev => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                  disabled={pagination.page === 1}
                  className="btn btn-outline btn-sm"
                >
                  Previous
                </button>
                <span className="text-xs font-medium text-stone-600 tabular-nums">
                  Page {pagination.page} of {pagination.pages}
                </span>
                <button
                  type="button"
                  onClick={() => setPagination(prev => ({ ...prev, page: Math.min(prev.pages, prev.page + 1) }))}
                  disabled={pagination.page === pagination.pages}
                  className="btn btn-outline btn-sm"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default JobListings;
