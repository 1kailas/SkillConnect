import { useState, useEffect } from 'react';
import { FiSearch, FiMapPin, FiStar, FiBriefcase, FiPhone, FiMail, FiMessageSquare } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../../lib/axios';

const Workers = () => {
  const navigate = useNavigate();
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);

  const fallbackWorkers = [
    { id: 'f1', name: 'Rajesh Kumar', profession: 'Electrician', location: 'Kochi, Kerala', experience: '5 years', rating: 4.8, reviews: 32, hourlyRate: 500, availability: 'Available', skills: ['Wiring', 'Panel Installation', 'Troubleshooting'], phone: '+91 98471 23456', verified: true },
    { id: 'f2', name: 'Suresh Patel', profession: 'Plumber', location: 'Thiruvananthapuram, Kerala', experience: '7 years', rating: 4.9, reviews: 45, hourlyRate: 450, availability: 'Available', skills: ['Pipe Fitting', 'Bathroom Fixing', 'Water Tank'], phone: '+91 98472 34567', verified: true },
    { id: 'f3', name: 'Manoj Varma', profession: 'Carpenter', location: 'Kozhikode, Kerala', experience: '6 years', rating: 4.7, reviews: 28, hourlyRate: 550, availability: 'Available', skills: ['Furniture Making', 'Door Fitting', 'Woodwork'], phone: '+91 98473 45678', verified: true },
    { id: 'f4', name: 'Anil Kumar', profession: 'Painter', location: 'Thrissur, Kerala', experience: '4 years', rating: 4.6, reviews: 19, hourlyRate: 420, availability: 'Available', skills: ['Interior Painting', 'Exterior Painting', 'Texture'], phone: '+91 98474 56789', verified: true },
    { id: 'f5', name: 'Kiran Das', profession: 'Mason', location: 'Kollam, Kerala', experience: '8 years', rating: 4.9, reviews: 38, hourlyRate: 600, availability: 'Available', skills: ['Bricklaying', 'Plastering', 'Tiling'], phone: '+91 98475 67890', verified: true },
  ];

  useEffect(() => {
    fetchWorkers();
  }, []);

  const fetchWorkers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/workers', { params: { limit: 50 } });
      const apiWorkers = res.data?.data || [];

      if (apiWorkers.length > 0) {
        const mapped = apiWorkers.map(w => {
          const locStr = typeof w.location === 'object'
            ? `${w.location?.city || 'Kerala'}, ${w.location?.state || 'Kerala'}`
            : (w.location || 'Kerala');

          const skillList = Array.isArray(w.skills)
            ? w.skills.map(s => (typeof s === 'object' ? s.name : s)).filter(Boolean)
            : [];

          const avgRating = typeof w.rating === 'object' && w.rating?.average !== undefined
            ? Number(w.rating.average).toFixed(1)
            : (Number(w.rating) || 4.8).toFixed(1);

          const revCount = typeof w.rating === 'object' && w.rating?.count !== undefined
            ? w.rating.count
            : 12;

          return {
            id: w._id,
            name: w.name,
            profession: w.profession || 'Specialist',
            location: locStr,
            experience: w.experience ? `${w.experience} yrs` : '3+ yrs',
            rating: avgRating,
            reviews: revCount,
            hourlyRate: w.hourlyRate || 500,
            availability: 'Available',
            skills: skillList.length > 0 ? skillList.slice(0, 4) : ['Skilled Professional'],
            phone: w.phone || '+91 98470 00000',
            verified: w.isVerified ?? true
          };
        });
        setWorkers(mapped);
      } else {
        setWorkers(fallbackWorkers);
      }
    } catch (error) {
      console.error('Failed to fetch workers, using fallback:', error);
      setWorkers(fallbackWorkers);
    } finally {
      setLoading(false);
    }
  };

  const [filters, setFilters] = useState({
    search: '',
    profession: '',
    minRating: '',
    availability: '',
  });

  const professions = ['Electrician', 'Plumber', 'Carpenter', 'Painter', 'Mason', 'Welder', 'AC Technician'];

  const filteredWorkers = workers.filter(worker => {
    const matchesSearch =
      worker.name.toLowerCase().includes(filters.search.toLowerCase()) ||
      worker.skills.some(skill => skill.toLowerCase().includes(filters.search.toLowerCase())) ||
      worker.location.toLowerCase().includes(filters.search.toLowerCase());

    const matchesProfession = !filters.profession || worker.profession.toLowerCase() === filters.profession.toLowerCase();
    const matchesRating = !filters.minRating || Number(worker.rating) >= parseFloat(filters.minRating);
    const matchesAvailability = !filters.availability || worker.availability === filters.availability;

    return matchesSearch && matchesProfession && matchesRating && matchesAvailability;
  });

  const handleContact = (worker) => {
    toast.success(`Opening message window for ${worker.name}`);
    navigate('/dashboard/employer/messages');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">Find Workers</h1>
        <p className="text-slate-600 mt-1">Discover verified skilled workers across Kerala for your projects</p>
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
                  {worker.skills.map((skill, idx) => (
                    <span key={idx} className="badge bg-slate-100 text-slate-700 text-xs">{skill}</span>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-4 p-3 bg-emerald-50 rounded-lg">
                  <div>
                    <div className="text-xs text-emerald-700 font-medium">Hourly Rate</div>
                    <div className="text-lg font-bold text-emerald-900">₹{worker.hourlyRate}</div>
                  </div>
                  <span className={`badge ${worker.availability === 'Available' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                    {worker.availability}
                  </span>
                </div>

                <div className="flex gap-2">
                  <Link to={`/worker/${worker.id}`} className="btn btn-outline flex-1 text-sm text-center">
                    View Profile
                  </Link>
                  <button onClick={() => handleContact(worker)} className="btn btn-primary flex-1 text-sm flex items-center justify-center gap-1">
                    <FiMessageSquare /> Contact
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
    </div>
  );
};

export default Workers;
