import { useState, useEffect } from 'react';
import { FiImage, FiPlus, FiTrash2, FiExternalLink, FiX } from 'react-icons/fi';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../../lib/axios';
import LoadingSpinner from '../../../components/LoadingSpinner';
import ConfirmModal from '../../../components/ConfirmModal';
import assetUrl from '../../../lib/assetUrl';

const Portfolio = () => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [previewItem, setPreviewItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [portfolio, setPortfolio] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [imageFile, setImageFile] = useState(null);

  const openAddModal = () => {
    setImageFile(null);
    setShowAddModal(true);
  };

  const closeAddModal = () => {
    setShowAddModal(false);
    setImageFile(null);
  };

  const [newProject, setNewProject] = useState({
    title: '',
    description: '',
    category: 'Residential',
    projectDate: '',
    client: ''
  });

  const categories = ['All', 'Residential', 'Commercial', 'Industrial', 'Renewable Energy'];
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    fetchPortfolio();
  }, []);

  const fetchPortfolio = async () => {
    try {
      setLoading(true);
      const res = await api.get('/auth/me');
      const workerPortfolio = res.data?.data?.portfolio || [];

      const mapped = workerPortfolio.map((item, i) => ({
        id: item._id || `item-${i}`,
        title: item.title,
        description: item.description,
        category: item.category || 'Residential',
        date: item.projectDate ? new Date(item.projectDate).toLocaleDateString() : (item.date || 'Recent'),
        client: item.client || 'Private Client',
        images: item.imageUrl ? [assetUrl(item.imageUrl)] : []
      }));
      setPortfolio(mapped);
    } catch (err) {
      console.error('Failed to fetch portfolio:', err);
      toast.error(err.response?.data?.message || 'Failed to load portfolio');
      setPortfolio([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredPortfolio = selectedCategory === 'All' 
    ? portfolio 
    : portfolio.filter(item => item.category === selectedCategory);

  const confirmDeleteItem = async () => {
    if (!deleteTarget) return;

    try {
      setDeleting(true);
      await api.delete(`/workers/portfolio/${deleteTarget.id}`);
      setPortfolio(prev => prev.filter(item => item.id !== deleteTarget.id));
      toast.success('Project removed from portfolio');
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to remove project');
    } finally {
      setDeleting(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newProject.title.trim()) {
      toast.error('Please enter a project title');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        title: newProject.title.trim(),
        description: newProject.description.trim(),
        category: newProject.category,
        projectDate: newProject.projectDate || new Date().toISOString(),
        client: newProject.client.trim() || 'Client Project'
      };

      let res;
      if (imageFile) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => {
          formData.append(key, value ?? '');
        });
        formData.append('image', imageFile);
        res = await api.post('/workers/portfolio', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } else {
        res = await api.post('/workers/portfolio', payload);
      }

      const savedItems = res.data?.data?.portfolio || [];
      const latest = savedItems[savedItems.length - 1];

      const created = {
        id: latest?._id || Date.now(),
        title: payload.title,
        description: payload.description,
        category: payload.category,
        date: payload.projectDate,
        client: payload.client,
        images: latest?.imageUrl ? [assetUrl(latest.imageUrl)] : []
      };

      setPortfolio(prev => [created, ...prev]);
      toast.success('Portfolio item added successfully!');
      setNewProject({ title: '', description: '', category: 'Residential', projectDate: '', client: '' });
      closeAddModal();
    } catch (error) {
      console.error('Error adding portfolio item:', error);
      toast.error(error.response?.data?.message || 'Failed to add project');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading portfolio..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">Portfolio</h1>
          <p className="text-slate-600 mt-1">Showcase your best craftsmanship and verified projects across Kerala</p>
        </div>
        <button onClick={openAddModal} className="btn btn-primary w-full sm:w-auto">
          <FiPlus /> Add Project
        </button>
      </div>

      <div className="card">
        <div className="flex flex-wrap gap-2">
          {categories.map(category => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`px-4 py-2 rounded-lg font-medium transition text-sm ${
                selectedCategory === category
                  ? 'bg-primary-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {filteredPortfolio.length === 0 ? (
        <div className="card text-center py-12">
          <FiImage className="w-16 h-16 mx-auto text-slate-400 mb-4" />
          <h3 className="text-xl font-semibold text-slate-900 mb-2">No projects yet</h3>
          <p className="text-slate-600 mb-4">Start building your portfolio by adding your completed projects</p>
          <button onClick={openAddModal} className="btn btn-primary">
            <FiPlus /> Add First Project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPortfolio.map((item, index) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="card overflow-hidden hover:shadow-lg transition flex flex-col justify-between h-full"
            >
              <div>
                <div className="relative h-48 bg-slate-200 rounded-lg overflow-hidden mb-4">
                  {item.images[0] ? (
                    <img src={item.images[0]} alt={item.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200">
                      <FiImage className="w-10 h-10 text-slate-400" />
                    </div>
                  )}
                  <span className="absolute top-2 right-2 badge bg-white/90 text-slate-700 font-semibold">{item.category}</span>
                </div>
                <h3 className="text-lg font-semibold text-slate-900 mb-2">{item.title}</h3>
                <p className="text-sm text-slate-600 mb-3 line-clamp-2">{item.description}</p>
                <div className="text-xs text-slate-500 mb-4 space-y-1">
                  <p><span className="font-medium text-slate-700">Client:</span> {item.client}</p>
                  <p><span className="font-medium text-slate-700">Date:</span> {item.date}</p>
                </div>
              </div>
              <div className="flex gap-2 mt-auto pt-3 border-t border-slate-100">
                <button 
                  onClick={() => setPreviewItem(item)} 
                  className="btn btn-outline flex-1 text-sm flex items-center justify-center gap-1"
                >
                  <FiExternalLink /> View Details
                </button>
                <button 
                  onClick={() => setDeleteTarget(item)}
                  className="btn btn-outline text-rose-600 hover:text-rose-700 hover:border-rose-600 text-sm px-3"
                  title="Remove Project"
                >
                  <FiTrash2 />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Details Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 overflow-y-auto backdrop-blur-xs">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-2xl p-6 max-w-xl w-full my-8 shadow-2xl">
            <div className="relative h-64 bg-slate-200 rounded-xl overflow-hidden mb-4">
              {previewItem.images[0] ? (
                <img src={previewItem.images[0]} alt={previewItem.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200">
                  <FiImage className="w-12 h-12 text-slate-400" />
                </div>
              )}
              <span className="absolute top-3 right-3 badge bg-white/90 backdrop-blur text-slate-800 font-semibold">{previewItem.category}</span>
            </div>
            <h2 className="text-2xl font-heading font-bold text-slate-900 mb-2">{previewItem.title}</h2>
            <p className="text-slate-600 mb-4 text-sm leading-relaxed">{previewItem.description}</p>
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl text-sm mb-6">
              <div>
                <p className="text-slate-400 text-xs">Client</p>
                <p className="font-semibold text-slate-800">{previewItem.client}</p>
              </div>
              <div>
                <p className="text-slate-400 text-xs">Completion Date</p>
                <p className="font-semibold text-slate-800">{previewItem.date}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <button onClick={() => setPreviewItem(null)} className="btn btn-secondary px-6">Close</button>
            </div>
          </motion.div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-2xl p-6 max-w-2xl w-full my-8 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-heading font-bold text-slate-900">Add Portfolio Project</h2>
              <button onClick={closeAddModal} className="text-slate-400 hover:text-slate-600">
                <FiX className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="label">Project Title *</label>
                <input 
                  type="text" 
                  className="input" 
                  value={newProject.title}
                  onChange={(e) => setNewProject({ ...newProject, title: e.target.value })}
                  placeholder="e.g., Home Electrical Wiring - Villa Project" 
                  required 
                />
              </div>
              <div>
                <label className="label">Description *</label>
                <textarea 
                  className="input" 
                  rows="3" 
                  value={newProject.description}
                  onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                  placeholder="Describe your craft, materials used, and work scope..." 
                  required
                ></textarea>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="label">Category *</label>
                  <select 
                    className="input"
                    value={newProject.category}
                    onChange={(e) => setNewProject({ ...newProject, category: e.target.value })}
                    required
                  >
                    <option value="Residential">Residential</option>
                    <option value="Commercial">Commercial</option>
                    <option value="Industrial">Industrial</option>
                    <option value="Renewable Energy">Renewable Energy</option>
                  </select>
                </div>
                <div>
                  <label className="label">Completion Date *</label>
                  <input 
                    type="date" 
                    className="input"
                    value={newProject.projectDate}
                    onChange={(e) => setNewProject({ ...newProject, projectDate: e.target.value })}
                    required 
                  />
                </div>
              </div>
              <div>
                <label className="label">Client Name</label>
                <input 
                  type="text" 
                  className="input"
                  value={newProject.client}
                  onChange={(e) => setNewProject({ ...newProject, client: e.target.value })}
                  placeholder="e.g. Modern Builders, Kochi" 
                />
              </div>
              <div>
                <label className="label">Project Photo (optional)</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="input file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-primary-50 file:text-primary-700 file:font-medium"
                />
                <p className="text-xs text-slate-500 mt-1">JPEG or PNG, up to 5 MB.</p>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeAddModal} className="btn btn-outline flex-1">Cancel</button>
                <button type="submit" disabled={submitting} className="btn btn-primary flex-1">
                  {submitting ? 'Adding...' : 'Add Project'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Remove Project"
        message={`Are you sure you want to remove "${deleteTarget?.title}" from your portfolio?`}
        confirmLabel="Remove Project"
        loading={deleting}
        onConfirm={confirmDeleteItem}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default Portfolio;
