import { useState } from 'react';
import { FiEdit3 } from 'react-icons/fi';
import toast from 'react-hot-toast';
import aiService from '../services/aiService';

const AIEnhanceButton = ({ text, onEnhanced, type = 'jobDescription' }) => {
  const [loading, setLoading] = useState(false);

  const handleEnhance = async () => {
    if (!text || text.length < 10) {
      toast.error('Please write at least a brief description first');
      return;
    }

    setLoading(true);
    try {
      const response = await aiService.enhanceText(text, type);

      if (response.success && response.data) {
        onEnhanced(response.data.enhanced || response.data);
        toast.success('Text refined');
      }
    } catch (error) {
      console.error('Error enhancing text:', error);
      toast.error(error.response?.data?.message || 'Could not refine wording right now');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleEnhance}
      disabled={loading}
      className="btn btn-outline btn-sm"
      title="Polish wording and clarity"
    >
      <FiEdit3 className="w-3.5 h-3.5" aria-hidden="true" />
      {loading ? 'Refining...' : 'Polish wording'}
    </button>
  );
};

export default AIEnhanceButton;
