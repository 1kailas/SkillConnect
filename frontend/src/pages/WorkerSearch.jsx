import { useState, useEffect, lazy, Suspense } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { FiSearch, FiMapPin, FiStar, FiAward, FiGrid, FiMap } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../lib/axios';
import LoadingSpinner, { Skeleton } from '../components/LoadingSpinner';

const LocationMap = lazy(() => import('../components/LocationMap'));

const KERALA_CITY_COORDS = {
  kochi: [9.9312, 76.2673],
  ernakulam: [9.9816, 76.2999],
  thiruvananthapuram: [8.5241, 76.9366],
  trivandrum: [8.5241, 76.9366],
  kozhikode: [11.2588, 75.7804],
  calicut: [11.2588, 75.7804],
  thrissur: [10.5276, 76.2144],
  kottayam: [9.5916, 76.5222],
  kollam: [8.8932, 76.6141],
  alappuzha: [9.4981, 76.3388],
  palakkad: [10.7867, 76.6548],
};

const WorkerSearch = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid');
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || searchParams.get('profession') || '',
    location: searchParams.get('location') || searchParams.get('district') || searchParams.get('city') || '',
    rating: searchParams.get('rating') || '',
    verifiedOnly: false
  });
  const [sortBy, setSortBy] = useState('rating');

  const categories = ['All', 'Electrician', 'Plumber', 'Carpenter', 'Mason', 'Painter', 'Welder', 'AC Technician', 'Driver', 'Security', 'Other'];
  const locations = ['All', 'Kochi', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur', 'Kottayam'];

  useEffect(() => {
    const cat = searchParams.get('category') || searchParams.get('profession');
    const loc = searchParams.get('location') || searchParams.get('district') || searchParams.get('city');
    const srch = searchParams.get('search');
    const rat = searchParams.get('rating');
    if (cat || loc || srch || rat) {
      setFilters(prev => ({
        ...prev,
        category: cat !== null ? (cat || '') : prev.category,
        location: loc !== null ? (loc || '') : prev.location,
        search: srch !== null ? (srch || '') : prev.search,
        rating: rat !== null ? (rat || '') : prev.rating
      }));
    }
  }, [searchParams]);

  useEffect(() => {
    fetchWorkers();
  }, []);

  const fetchWorkers = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/workers', { params: { limit: 100 } });
      setWorkers(data.data || []);
    } catch (error) {
      console.error('Error fetching workers:', error);
      toast.error('Failed to load workers');
    } finally {
      setLoading(false);
    }
  };

  const handleClearFilters = () => {
    setFilters({ search: '', category: '', location: '', rating: '', verifiedOnly: false });
  };

  const locationMatches = (workerCity, filterLocation) => {
    if (!filterLocation || filterLocation === 'All') return true;
    const city = (workerCity || '').toLowerCase();
    const target = filterLocation.toLowerCase();
    if (city === target || city.includes(target)) return true;
    if ((target === 'thiruvananthapuram' || target === 'trivandrum') && (city === 'trivandrum' || city === 'thiruvananthapuram')) return true;
    if ((target === 'kochi' || target === 'ernakulam') && (city === 'kochi' || city === 'ernakulam')) return true;
    return false;
  };

  const filteredWorkers = workers.filter(worker => {
    const searchLower = filters.search.trim().toLowerCase();
    const matchesSearch = searchLower === '' ||
      worker.name?.toLowerCase().includes(searchLower) ||
      worker.profession?.toLowerCase().includes(searchLower) ||
      worker.location?.city?.toLowerCase().includes(searchLower) ||
      (Array.isArray(worker.skills) && worker.skills.some(s => (typeof s === 'string' ? s : s?.name || '').toLowerCase().includes(searchLower)));

    const matchesCategory = filters.category === '' || filters.category === 'All' ||
      worker.profession?.toLowerCase().includes(filters.category.toLowerCase());

    const matchesLocation = locationMatches(worker.location?.city, filters.location);

    const workerRating = typeof worker.rating === 'object' && worker.rating !== null
      ? (worker.rating.average || 0)
      : (Number(worker.rating) || 0);
    const matchesRating = filters.rating === '' || workerRating >= parseFloat(filters.rating);
    const matchesVerified = !filters.verifiedOnly || worker.isVerified;

    return matchesSearch && matchesCategory && matchesLocation && matchesRating && matchesVerified;
  }).sort((a, b) => {
    const ratingA = typeof a.rating === 'object' && a.rating !== null ? (a.rating.average || 0) : (Number(a.rating) || 0);
    const ratingB = typeof b.rating === 'object' && b.rating !== null ? (b.rating.average || 0) : (Number(b.rating) || 0);
    const reviewsA = typeof a.rating === 'object' && a.rating !== null ? (a.rating.count || 0) : (a.totalReviews || 0);
    const reviewsB = typeof b.rating === 'object' && b.rating !== null ? (b.rating.count || 0) : (b.totalReviews || 0);

    if (sortBy === 'rating') return ratingB - ratingA;
    if (sortBy === 'reviews') return reviewsB - reviewsA;
    if (sortBy === 'experience') return (b.experience || 0) - (a.experience || 0);
    if (sortBy === 'rate_asc') return (a.hourlyRate || 0) - (b.hourlyRate || 0);
    if (sortBy === 'rate_desc') return (b.hourlyRate || 0) - (a.hourlyRate || 0);
    return 0;
  });

  const getWorkerCoords = (worker, idx) => {
    const coords = worker.location?.coordinates;
    if (Array.isArray(coords) && coords.length === 2 && Number.isFinite(coords[0]) && Number.isFinite(coords[1])) {
      return [coords[1], coords[0]];
    }
    const cityKey = (worker.location?.city || '').toLowerCase().trim();
    const base = KERALA_CITY_COORDS[cityKey] || [10.8505, 76.2711];
    const jitterLat = ((idx % 5) - 2) * 0.012;
    const jitterLng = (((idx * 3) % 5) - 2) * 0.012;
    return [base[0] + jitterLat, base[1] + jitterLng];
  };

  const mapMarkers = filteredWorkers.map((worker, idx) => {
    const [lat, lng] = getWorkerCoords(worker, idx);
    const ratingVal = typeof worker.rating === 'object' && worker.rating?.average
      ? Number(worker.rating.average).toFixed(1)
      : Number(worker.rating || 0).toFixed(1);
    return {
      lat,
      lng,
      popup: {
        title: worker.name,
        description: `${worker.profession} • ₹${worker.hourlyRate || 350}/hr • ${ratingVal} rating (${worker.location?.city || 'Kerala'})`,
        action: () => navigate(`/workers/${worker._id}`),
        actionLabel: 'View Profile',
      },
    };
  });

  const hasActiveFilters = Boolean(filters.search || (filters.category && filters.category !== 'All') || (filters.location && filters.location !== 'All') || filters.rating);

  return (
    <div className="py-8 sm:py-10 min-h-screen">
      <div className="container-custom">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-stone-900 mb-1">Skilled Workers Directory</h1>
          <p className="text-stone-600 text-sm sm:text-base">
            Filter by trade, Kerala city, hourly rate, and ratings. Click any profile to message or hire directly.
          </p>
        </div>

        {/* Always-visible, straightforward Filter Toolbar */}
        <div className="card mb-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 relative">
              <label htmlFor="worker-search-input" className="label text-xs">Search name or skill</label>
              <div className="relative">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" aria-hidden="true" />
                <input
                  id="worker-search-input"
                  type="text"
                  placeholder="Name, trade, or skill (e.g. Solar, Wiring)..."
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  className="input pl-10"
                />
              </div>
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="worker-filter-category" className="label text-xs">Trade</label>
              <select
                id="worker-filter-category"
                value={filters.category || 'All'}
                onChange={(e) => setFilters({ ...filters, category: e.target.value === 'All' ? '' : e.target.value })}
                className="input"
              >
                {categories.map(cat => <option key={cat} value={cat}>{cat === 'All' ? 'All Trades' : cat}</option>)}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="worker-filter-location" className="label text-xs">City / District</label>
              <select
                id="worker-filter-location"
                value={filters.location || 'All'}
                onChange={(e) => setFilters({ ...filters, location: e.target.value === 'All' ? '' : e.target.value })}
                className="input"
              >
                {locations.map(loc => <option key={loc} value={loc}>{loc === 'All' ? 'All Kerala' : loc}</option>)}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="worker-filter-rating" className="label text-xs">Minimum Rating</label>
              <select
                id="worker-filter-rating"
                value={filters.rating}
                onChange={(e) => setFilters({ ...filters, rating: e.target.value })}
                className="input"
              >
                <option value="">Any rating</option>
                <option value="4.5">4.5+ stars</option>
                <option value="4.0">4.0+ stars</option>
                <option value="3.5">3.5+ stars</option>
              </select>
            </div>
          </div>

          <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium text-stone-700">
            <input type="checkbox" checked={filters.verifiedOnly} onChange={(e) => setFilters({ ...filters, verifiedOnly: e.target.checked })} className="h-4 w-4 rounded border-stone-300 text-primary-700" />
            Verified only
          </label>

          {hasActiveFilters && (
            <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
              <span className="text-stone-500">Filters applied</span>
              <button type="button" onClick={handleClearFilters} className="font-semibold text-primary-800 hover:underline">
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {/* Results Header + View Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <p className="text-stone-700 text-sm font-medium tabular-nums">
            {loading ? 'Loading workers...' : `${filteredWorkers.length} worker${filteredWorkers.length === 1 ? '' : 's'} shown`}
          </p>
          <div className="flex flex-wrap items-center gap-3 self-end sm:self-auto">
            <div className="inline-flex rounded-lg bg-white border border-stone-300 p-0.5" role="group" aria-label="Display format">
              <button
                type="button"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'grid' ? 'bg-stone-900 text-white' : 'text-stone-700 hover:text-stone-900'
                }`}
              >
                <FiGrid className="w-3.5 h-3.5" aria-hidden="true" /> Cards
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'map'}
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'map' ? 'bg-stone-900 text-white' : 'text-stone-700 hover:text-stone-900'
                }`}
              >
                <FiMap className="w-3.5 h-3.5" aria-hidden="true" /> Map
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="worker-sort" className="text-xs text-stone-600 font-medium whitespace-nowrap">Sort:</label>
              <select
                id="worker-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="input w-auto py-1.5 min-h-[36px] text-xs font-medium"
              >
                <option value="rating">Highest Rated</option>
                <option value="reviews">Most Reviews</option>
                <option value="experience">Most Experience</option>
                <option value="rate_asc">Lowest Hourly Rate</option>
                <option value="rate_desc">Highest Hourly Rate</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="card p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <Skeleton variant="avatar" className="w-12 h-12" />
                  <div className="flex-1 space-y-2">
                    <Skeleton variant="title" className="h-4 w-2/3" />
                    <Skeleton variant="text" className="h-3 w-1/2" />
                  </div>
                </div>
                <Skeleton variant="card" className="h-12" />
                <Skeleton variant="button" className="w-full h-9" />
              </div>
            ))}
          </div>
        ) : viewMode === 'map' ? (
          <div className="space-y-3">
            <Suspense fallback={<LoadingSpinner text="Loading Kerala map..." />}>
              <LocationMap
                center={mapMarkers[0] ? [mapMarkers[0].lat, mapMarkers[0].lng] : [10.8505, 76.2711]}
                zoom={filteredWorkers.length === 1 ? 12 : 8}
                markers={mapMarkers}
                height="500px"
                interactive={false}
              />
            </Suspense>
            <p className="text-xs text-stone-600">
              Showing {mapMarkers.length} pinned workers across Kerala. Select a pin to inspect rates and open the profile.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredWorkers.map((worker) => {
              const ratingAvg = (typeof worker.rating === 'object' && worker.rating?.average)
                ? Number(worker.rating.average).toFixed(1)
                : Number(worker.rating || 0).toFixed(1);
              const ratingCnt = typeof worker.rating === 'object' ? (worker.rating?.count || 0) : (worker.totalReviews || 0);

              return (
                <div key={worker._id} className="card hover:border-stone-300 flex flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-lg bg-primary-50 text-primary-800 border border-primary-200 flex items-center justify-center font-bold text-base shrink-0 overflow-hidden">
                          {worker.avatar ? (
                            <img src={worker.avatar} alt={worker.name} className="w-full h-full object-cover" />
                          ) : (
                            worker.name?.charAt(0).toUpperCase() || 'W'
                          )}
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-heading font-bold text-stone-900 text-base truncate">{worker.name}</h2>
                          <p className="text-xs font-medium text-primary-800 truncate">{worker.profession}</p>
                        </div>
                      </div>
                      {worker.isVerified && (
                        <span className="badge badge-success shrink-0" title="Verified certificate">
                          <FiAward className="w-3 h-3" aria-hidden="true" /> Verified
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs text-stone-600 pb-3 mb-3 border-b border-stone-100 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <FiStar className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                        <span className="text-stone-900 font-semibold">{ratingAvg}</span>
                        <span className="text-stone-500">({ratingCnt})</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FiMapPin className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                        {worker.location?.city || 'Kerala'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs mb-4 tabular-nums">
                      <div>
                        <span className="text-stone-500">Rate: </span>
                        <span className="font-bold text-stone-900 text-sm">₹{worker.hourlyRate || 350}/hr</span>
                      </div>
                      <div>
                        <span className="text-stone-500">Exp: </span>
                        <span className="font-semibold text-stone-800">{worker.experience || 2} yrs</span>
                      </div>
                      <span className={`font-semibold ${worker.isActive !== false ? 'text-emerald-700' : 'text-stone-500'}`}>
                        {worker.isActive !== false ? 'Available' : 'Busy'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-4 min-h-[26px]">
                      {worker.skills && worker.skills.length > 0 ? (
                        worker.skills.slice(0, 3).map((skill, i) => (
                          <span key={i} className="px-2 py-0.5 bg-stone-100 text-stone-700 rounded text-xs">
                            {typeof skill === 'string' ? skill : skill.name}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-stone-400">General Trade Services</span>
                      )}
                    </div>
                  </div>

                  <Link to={`/workers/${worker._id}`} className="btn btn-primary btn-sm w-full">
                    View profile
                  </Link>
                </div>
              );
            })}
          </div>
        )}

        {!loading && filteredWorkers.length === 0 && (
          <div className="card text-center py-12 max-w-md mx-auto mt-6">
            <FiSearch className="w-10 h-10 mx-auto text-stone-400 mb-3" aria-hidden="true" />
            <h3 className="text-base font-heading font-bold text-stone-900 mb-1">No workers match these filters</h3>
            <p className="text-sm text-stone-600 mb-5">Try another city or reset filters to see all available tradespeople.</p>
            <button type="button" onClick={handleClearFilters} className="btn btn-primary btn-sm mx-auto">
              Reset Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkerSearch;
