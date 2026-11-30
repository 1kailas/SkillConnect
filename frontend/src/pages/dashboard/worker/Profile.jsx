import { useState, useMemo, useEffect } from 'react';
import { FiUser, FiMapPin, FiBriefcase, FiPhone, FiMail, FiEdit2, FiSave, FiX, FiPlus, FiZap, FiBarChart2, FiDollarSign } from 'react-icons/fi';
import useAuthStore from '../../../store/authStore';
import toast from 'react-hot-toast';
import AISkillRecommender from '../../../components/AISkillRecommender';
import AISkillGapAnalyzer from '../../../components/AISkillGapAnalyzer';
import AISalaryEstimator from '../../../components/AISalaryEstimator';
import AIEnhanceButton from '../../../components/AIEnhanceButton';
import SkillsManager from '../../../components/SkillsManager';
import LocationPicker from '../../../components/LocationPicker';
import { geoJsonToLatLng, resolveKeralaPoint } from '../../../utils/location';

const Profile = () => {
  const { user, updateProfile } = useAuthStore();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recommendedSkills, setRecommendedSkills] = useState([]);
  const [locationPoint, setLocationPoint] = useState(null);

  // Default worker profile values
  const profileUser = useMemo(() => user || {
    _id: '',
    name: 'Skilled Worker',
    email: '',
    phone: '',
    profession: 'Electrician',
    location: 'Kottayam, Kerala',
    experience: '5',
    hourlyRate: '550',
    bio: 'Licensed professional skilled in residential & commercial installations across Kerala.',
    skills: [
      { name: 'House Wiring', level: 'advanced', proofType: 'certificate', yearsOfExperience: 5, proof: { certificateTitle: 'Kerala Electrical Wireman Permit', certificateIssuer: 'Kerala Electrical Inspectorate' } },
      { name: 'Solar Inverter Setup', level: 'intermediate', proofType: 'certificate', yearsOfExperience: 3, proof: { certificateTitle: 'ANERT Solar Certification', certificateIssuer: 'ANERT Kerala' } },
      { name: 'Industrial Panel Board', level: 'advanced', proofType: 'project', yearsOfExperience: 4, proof: {} },
      { name: 'Smart Home Automation', level: 'intermediate', proofType: 'none', yearsOfExperience: 2, proof: {} }
    ],
    role: 'worker'
  }, [user]);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    profession: '',
    location: '',
    experience: '',
    hourlyRate: '',
    bio: '',
    skills: [],
  });

  const resetFormFromUser = () => {
    let skills = [];
    if (Array.isArray(profileUser?.skills)) {
      skills = profileUser.skills.map(skill => {
        if (typeof skill === 'string') {
          return {
            name: skill,
            level: 'beginner',
            proofType: 'none',
            yearsOfExperience: 0,
            proof: {}
          };
        }
        return skill;
      });
    }

    const location = typeof profileUser?.location === 'string'
      ? profileUser.location
      : profileUser?.location?.address || profileUser?.location?.city || '';

    const existingPoint = geoJsonToLatLng(profileUser?.location);
    setLocationPoint(existingPoint ? { ...existingPoint, address: profileUser?.location?.address || '', city: profileUser?.location?.city || '' } : null);

    setFormData({
      name: profileUser?.name || '',
      email: profileUser?.email || '',
      phone: profileUser?.phone || '',
      profession: profileUser?.profession || '',
      location,
      experience: profileUser?.experience?.toString() || '',
      hourlyRate: profileUser?.hourlyRate?.toString() || '',
      bio: profileUser?.bio || '',
      skills,
    });
  };

  // Populate form data when profileUser changes
  useEffect(() => {
    resetFormFromUser();
  }, [profileUser]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const point = resolveKeralaPoint({ pickedPoint: locationPoint, city: formData.location.split(',')[0]?.trim() });
      const updatedData = {
        ...formData,
        location: {
          type: 'Point',
          coordinates: [point.lng, point.lat],
          address: locationPoint?.address || formData.location,
          city: locationPoint?.city || formData.location.split(',')[0]?.trim() || 'Kerala',
          state: 'Kerala',
        },
        experience: Number(formData.experience) || 0,
        hourlyRate: Number(formData.hourlyRate) || 0,
      };
      await updateProfile(updatedData);
      setIsEditing(false);
    } catch (_error) {
      // Error toast is already displayed by authStore
    } finally {
      setLoading(false);
    }
  };

  const handleAddRecommendedSkill = async (skillName) => {
    const exists = formData.skills.some(s => (typeof s === 'string' ? s : s.name).toLowerCase() === skillName.toLowerCase());
    if (exists) {
      toast('Skill is already on your profile');
      return;
    }
    const nextSkills = [
      ...formData.skills,
      { name: skillName, level: 'beginner', proofType: 'none', yearsOfExperience: 0, proof: {} }
    ];
    try {
      await updateProfile({ skills: nextSkills });
      setRecommendedSkills(prev => prev.filter(s => s !== skillName));
    } catch (_error) {
      // Handled by authStore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">My Profile</h1>
          <p className="text-slate-600 mt-1">Manage your personal information</p>
        </div>
        {!isEditing && (
          <button onClick={() => setIsEditing(true)} className="btn btn-primary w-full sm:w-auto">
            <FiEdit2 /> Edit Profile
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card lg:col-span-1">
          <div className="text-center">
            <div className="w-32 h-32 bg-gradient-to-br from-primary-500 to-primary-700 rounded-full flex items-center justify-center text-white text-5xl font-bold mx-auto mb-4 overflow-hidden">
              {profileUser?.avatar ? (
                <img src={profileUser.avatar} alt={profileUser?.name} className="w-full h-full object-cover" />
              ) : (
                profileUser?.name?.charAt(0) || 'W'
              )}
            </div>
            <h2 className="text-xl font-heading font-bold text-slate-900">{profileUser?.name}</h2>
            <p className="text-slate-600">{profileUser?.profession || 'Worker'}</p>
            <div className="flex items-center justify-center gap-2 mt-2 text-sm text-slate-500">
              <FiMapPin className="w-4 h-4" />
              {typeof profileUser?.location === 'string' 
                ? profileUser.location 
                : profileUser?.location?.address || profileUser?.location?.city || 'Kerala'}
            </div>
            <div className="mt-6 pt-6 border-t space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Member Since</span>
                <span className="font-medium">
                  {profileUser?.createdAt
                    ? new Date(profileUser.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Completed Jobs</span>
                <span className="font-medium">{profileUser?.completedJobs || 0}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Verification</span>
                <span className={`font-medium ${profileUser?.isVerified ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {profileUser?.isVerified ? 'Verified Pro' : 'Pending Verification'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="card lg:col-span-2">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-heading font-bold text-slate-900">Personal Information</h3>
              {isEditing && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      resetFormFromUser();
                      setIsEditing(false);
                    }}
                    className="btn btn-outline text-sm"
                  >
                    <FiX /> Cancel
                  </button>
                  <button type="submit" disabled={loading} className="btn btn-primary text-sm">
                    {loading ? <div className="spinner border-white" /> : <><FiSave /> Save</>}
                  </button>
                </div>
              )}
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="label">Full Name *</label>
                <div className="relative">
                  <FiUser className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
                  <input type="text" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} disabled={!isEditing} className="input pl-10" required />
                </div>
              </div>
              <div>
                <label className="label">Profession *</label>
                <div className="relative">
                  <FiBriefcase className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
                  <input type="text" value={formData.profession} onChange={(e) => setFormData({...formData, profession: e.target.value})} disabled={!isEditing} className="input pl-10" placeholder="e.g., Electrician" required />
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="label">Email *</label>
                <div className="relative">
                  <FiMail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
                  <input type="email" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} disabled={!isEditing} className="input pl-10" required />
                </div>
              </div>
              <div>
                <label className="label">Phone *</label>
                <div className="relative">
                  <FiPhone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
                  <input type="tel" value={formData.phone} onChange={(e) => setFormData({...formData, phone: e.target.value})} disabled={!isEditing} className="input pl-10" required />
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="label">Location *</label>
                <div className="relative">
                  <FiMapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
                  <input type="text" value={formData.location} onChange={(e) => setFormData({...formData, location: e.target.value})} disabled={!isEditing} className="input pl-10" placeholder="e.g., Kottayam" required />
                </div>
              </div>
              <div>
                <label className="label">Experience (Years)</label>
                <input type="number" min="0" max="60" value={formData.experience} onChange={(e) => setFormData({...formData, experience: e.target.value})} disabled={!isEditing} className="input" placeholder="e.g., 5" />
              </div>
            </div>

            {isEditing && (
              <LocationPicker
                label="Exact base location"
                initialLocation={locationPoint}
                onLocationSelect={(point) => setLocationPoint(point)}
              />
            )}

            <div>
              <label className="label">Hourly Rate (₹)</label>
              <input type="number" min="0" value={formData.hourlyRate} onChange={(e) => setFormData({...formData, hourlyRate: e.target.value})} disabled={!isEditing} className="input" placeholder="e.g., 500" />
            </div>

            <div>
              <label className="label">Bio</label>
              <textarea value={formData.bio} onChange={(e) => setFormData({...formData, bio: e.target.value})} disabled={!isEditing} className="input min-h-[100px]" placeholder="Tell us about yourself..." />
              {isEditing && (
                <div className="mt-2">
                  <AIEnhanceButton
                    text={formData.bio}
                    type="workerBio"
                    onEnhanced={(enhanced) => setFormData({...formData, bio: enhanced})}
                  />
                </div>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Skills Management Section */}
      <div className="card">
        <SkillsManager 
          skills={formData.skills}
          onUpdate={(updatedSkills) => setFormData({...formData, skills: updatedSkills})}
          isEditing={isEditing}
        />
      </div>

      {/* AI Career Development Section */}
      {!isEditing && (
        <>
          {/* Related Trade Skills */}
          <div className="card">
            <div className="mb-4">
              <h2 className="text-lg font-heading font-bold text-stone-900 mb-1 flex items-center gap-2">
                <FiZap className="w-4 h-4 text-primary-700" aria-hidden="true" />
                <span>Related Skills for Your Trade</span>
              </h2>
              <p className="text-stone-600 text-sm">
                See related skills clients look for alongside {profileUser?.profession || 'your trade'}.
              </p>
            </div>
            <AISkillRecommender
              currentProfession={profileUser?.profession}
              currentSkills={Array.isArray(profileUser?.skills) 
                ? profileUser.skills.map(s => typeof s === 'string' ? s : s.name) 
                : []
              }
              onSkillsRecommended={(skills) => {
                setRecommendedSkills(skills);
              }}
            />
            {recommendedSkills.length > 0 && (
              <div className="mt-4 pt-4 border-t border-primary-200/60">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Click to add to your profile:
                </p>
                <div className="flex flex-wrap gap-2">
                  {recommendedSkills.map((skill) => (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => handleAddRecommendedSkill(skill)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-primary-700 hover:text-white text-primary-800 border border-primary-200 rounded-full text-xs font-semibold transition-colors shadow-2xs"
                    >
                      <FiPlus className="w-3.5 h-3.5" aria-hidden="true" /> {skill}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Career Progression Comparison */}
          <div className="card">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-lg font-heading font-bold text-stone-900 flex items-center gap-2">
                <FiBarChart2 className="w-4 h-4 text-primary-700" aria-hidden="true" />
                <span>Senior Trade Progression</span>
              </h2>
            </div>
            <p className="text-stone-600 mb-4 text-sm">
              Compare your current skill list against higher-paying senior roles.
            </p>
            <AISkillGapAnalyzer
              currentSkills={Array.isArray(profileUser?.skills) 
                ? profileUser.skills.map(s => typeof s === 'string' ? s : s.name)
                : []
              }
              targetProfession={`Senior ${profileUser?.profession || 'Professional'}`}
            />
          </div>

          {/* Local Wage Benchmark */}
          <div className="card">
            <div className="mb-4">
              <h2 className="text-lg font-heading font-bold text-stone-900 mb-1 flex items-center gap-2">
                <FiDollarSign className="w-4 h-4 text-primary-700" aria-hidden="true" />
                <span>Local Wage Benchmark</span>
              </h2>
              <p className="text-stone-600 text-sm">
                Check typical hourly and monthly rates in Kerala based on your skills, experience, and city.
              </p>
            </div>
            <AISalaryEstimator
              profession={profileUser?.profession}
              skills={Array.isArray(profileUser?.skills) ? profileUser.skills : []}
              experience={parseInt(profileUser?.experience) || 0}
              location={typeof profileUser?.location === 'string' ? profileUser.location : profileUser?.location?.city}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default Profile;
