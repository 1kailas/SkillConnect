import { useState } from 'react';
import { FiCompass, FiLoader } from 'react-icons/fi';
import toast from 'react-hot-toast';
import aiService from '../services/aiService';

const AIJobMatcher = ({ workerId, onMatchesFound }) => {
  const [loading, setLoading] = useState(false);

  const findMatches = async () => {
    if (!workerId) {
      toast.error('Worker profile not found');
      return;
    }

    setLoading(true);
    try {
      const response = await aiService.getJobRecommendations(workerId);

      if (response.success && response.data) {
        const recommendations = response.data.recommendations || [];

        if (recommendations.length > 0) {
          onMatchesFound(recommendations);
          toast.success('Updated matching suggestions');
        } else {
          toast('Add more skills to your profile for stronger job matches');
        }
      }
    } catch (error) {
      console.error('Error getting job matches:', error);
      toast.error(error.response?.data?.message || 'Failed to load suggestions');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={findMatches}
      disabled={loading}
      className="btn btn-secondary btn-sm"
    >
      {loading ? (
        <>
          <FiLoader className="w-4 h-4 animate-spin" aria-hidden="true" />
          Checking openings...
        </>
      ) : (
        <>
          <FiCompass className="w-4 h-4" aria-hidden="true" />
          Check matching roles
        </>
      )}
    </button>
  );
};

export default AIJobMatcher;
