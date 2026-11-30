import { useState, useEffect } from 'react';
import { FiSearch, FiMapPin, FiStar, FiBriefcase, FiMessageSquare, FiMap, FiUserCheck } from 'react-icons/fi';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../../lib/axios';
import LoadingSpinner from '../../../components/LoadingSpinner';
import HireWorkerModal from '../../../components/HireWorkerModal';

const Workers = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hireTarget, setHireTarget] = useState(null);
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    profession: '',
    minRating: '',
    availability: '',
    verifiedOnly: false,
  });

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) {
      setFilters(prev => ({ ...prev, search: q }));
    }
  }, [searchParams]);

  useEffect(() => {
    fetchWorkers();
  }, []);

  const fetchWorkers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/workers', { params: { limit: 100 } });
      const apiWorkers = res.data?.data || [];
      const mapped = apiWorkers.map(w => {
        const locStr = typeof w.location === 'object'
          ? [w.location?.city, w.location?.state].filter(Boolean).join(', ') || 'Kerala'
          : (w.location || 'Kerala');

        const skillList = Array.isArray(w.skills)
          ? w.skills.map(s => (typeof s === 'object' && s !== null ? s.name : s)).filter(Boolean)
          : [];

        const avgRating = typeof w.rating === 'object' && w.rating?.average !== undefined
          ? Number(w.rating.average).toFixed(1)
          : Number(w.rating || 0).toFixed(1);

        const revCount = typeof w.rating === 'object' && w.rating?.count !== undefined
          ? w.rating.count
          : 0;

        const rawAvail = typeof w.availability === 'object' && w.availability !== null
          ? w.availability.status
          : w.availability;
        const availLabel = rawAvail === 'busy' || rawAvail === 'unavailable' ? 'Busy' : 'Available';

        return {
          id: w._id,
          name: w.name,
          avatar: w.avatar || '',
          profession: w.profession || 'Not specified',
          location: locStr,
          experience: w.experience ? `${w.experience} yrs` : 'Not specified',
          rating: avgRating,
          reviews: revCount,
          hourlyRate: w.hourlyRate || null,
          availability: availLabel,
          skills: skillList.slice(0, 4),
          verified: Boolean(w.isVerified)
        };
      });
      setWorkers(mapped);
    } catch (error) {
      console.error('Failed to fetch workers:', error);
      toast.error(error.response?.data?.message || 'Failed to load workers');
      setWorkers([]);
    } finally {
      setLoading(false);
    }
  };

  const professions = ['Electrician', 'Plumber', 'Carpenter', 'Painter', 'Mason', 'Welder', 'AC Technician'];

  const filteredWorkers = workers.filter(worker => {
    const term = filters.search.trim().toLowerCase();
    const matchesSearch = !term ||
      worker.name.toLowerCase().includes(term) ||
      worker.profession.toLowerCase().includes(term) ||
      worker.skills.some(skill => skill.toLowerCase().includes(term)) ||
      worker.location.toLowerCase().includes(term);

    const matchesProfession = !filters.profession || worker.profession.toLowerCase() === filters.profession.toLowerCase();
    const matchesRating = !filters.minRating || Number(worker.rating) >= parseFloat(filters.minRating);
    const matchesAvailability = !filters.availability || worker.availability === filters.availability;
    const matchesVerified = !filters.verifiedOnly || worker.verified;

    return matchesSearch && matchesProfession && matchesRating && matchesAvailability && matchesVerified;
  });

  const handleContact = (worker) => {
    toast.success(`Opening conversation with ${worker.name}`);
    navigate('/dashboard/employer/messages', {
      state: { contactId: worker.id, contactName: worker.name }
    });
  };

  if (loading) {
    return <LoadingSpinner text="Searching skilled workers..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">Find Workers</h1>
          <p className="text-slate-600 mt-1">Discover verified skilled workers across Kerala for your projects</p>
        </div>
        <Link to="/dashboard/employer/workers/map" className="btn btn-outline w-full sm:w-auto">
          <FiMap /> Map View
        </Link>
      </div>

      <div className="card">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, skills, city..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="input pl-10 w-full"
            />
          </div>
          <select
            value={filters.profession}
            onChange={(e) => setFilters({ ...filters, profession: e.target.value })}
            className="input w-full"
          >
            <option value="">All Professions</option>
            {professions.map(prof => (
              <option key={prof} value={prof}>{prof}</option>
            ))}
          </select>
          <select
            value={filters.minRating}
            onChange={(e) => setFilters({ ...filters, minRating: e.target.value })}
            className="input w-full"
          >
            <option value="">All Ratings</option>
            <option value="4.5">4.5+ Stars</option>
            <option value="4.0">4.0+ Stars</option>
            <option value="3.5">3.5+ Stars</option>
          </select>
          <select
            value={filters.availability}
            onChange={(e) => setFilters({ ...filters, availability: e.target.value })}
            className="input w-full"
          >
            <option value="">All Availability</option>
            <option value="Available">Available Now</option>
            <option value="Busy">Busy</option>
          </select>
        </div>
        <label className="mt-4 flex min-h-[44px] items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={filters.verifiedOnly} onChange={(e) => setFilters({ ...filters, verifiedOnly: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-primary-700" />
          Verified only
        </label>
      </div>

      <div className="text-sm text-slate-600">
        Showing {filteredWorkers.length} worker{filteredWorkers.length !== 1 ? 's' : ''}
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full card text-center py-12">
            <div className="w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="mt-2 text-slate-500">Loading skilled workers...</p>
          </div>
        ) : (
          filteredWorkers.map((worker, index) => (
            <motion.div
              key={worker.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="card hover:shadow-lg transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start gap-4 mb-4">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center text-white font-bold text-xl flex-shrink-0">
                    {worker.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1">
                      <div className="truncate">
                        <h3 className="text-lg font-semibold text-slate-900 truncate">{worker.name}</h3>
                        <p className="text-sm text-slate-600 font-medium">{worker.profession}</p>
                      </div>
                      {worker.verified && (
                        <span className="badge bg-emerald-100 text-emerald-700 text-xs flex-shrink-0">Verified</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 mb-4">
                  <div className="flex items-center gap-2 text-sm text-slate-700">
                    <FiMapPin className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <span className="truncate">{worker.location}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-slate-700">
                    <FiBriefcase className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <span>{worker.experience} experience</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 text-amber-500">
                      {Array.from({ length: 5 }, (_, i) => (
                        <FiStar key={i} className={`w-4 h-4 ${i < Math.floor(Number(worker.rating)) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} />
                      ))}
                    </div>
                    <span className="text-sm font-semibold text-slate-900">{worker.rating}</span>
                    <span className="text-xs text-slate-500">({worker.reviews} reviews)</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-4">
                  {worker.skills.length > 0 ? worker.skills.map((skill, idx) => (
                    <span key={idx} className="badge bg-slate-100 text-slate-700 text-xs">{skill}</span>
                  )) : (
                    <span className="text-xs text-slate-500">No skills listed</span>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-4 p-3 bg-emerald-50 rounded-lg">
                  <div>
                    <div className="text-xs text-emerald-700 font-medium">Hourly Rate</div>
                    <div className="text-lg font-bold text-emerald-900">
                      {worker.hourlyRate ? `₹${worker.hourlyRate}` : 'Negotiable'}
                    </div>
                  </div>
                  <span className={`badge ${worker.availability === 'Available' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                    {worker.availability}
                  </span>
                </div>

                <div className="flex gap-2">
                  <Link to={`/workers/${worker.id}`} className="btn btn-outline flex-1 text-sm text-center">
                    View Profile
                  </Link>
                  <button onClick={() => handleContact(worker)} className="btn btn-outline flex-1 text-sm flex items-center justify-center gap-1">
                    <FiMessageSquare /> Contact
                  </button>
                  <button onClick={() => setHireTarget(worker)} className="btn btn-primary flex-1 text-sm flex items-center justify-center gap-1">
                    <FiUserCheck /> Hire
                  </button>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {filteredWorkers.length === 0 && !loading && (
        <div className="card text-center py-12">
          <FiSearch className="w-16 h-16 mx-auto text-slate-400 mb-4" />
          <h3 className="text-xl font-semibold text-slate-900 mb-2">No workers found</h3>
          <p className="text-slate-600">Try adjusting your search criteria or resetting filters</p>
        </div>
      )}
      <HireWorkerModal
        isOpen={Boolean(hireTarget)}
        worker={hireTarget}
        onClose={() => setHireTarget(null)}
      />
    </div>
  );
};

export default Workers;
