import { useState } from 'react';
import { FiPlusCircle, FiLoader } from 'react-icons/fi';
import toast from 'react-hot-toast';
import aiService from '../services/aiService';

const AISkillRecommender = ({ currentProfession, currentSkills = [], onSkillsRecommended }) => {
  const [loading, setLoading] = useState(false);

  const getRecommendations = async () => {
    if (!currentProfession) {
      toast.error('Please set your trade/profession first');
      return;
    }

    setLoading(true);
    try {
      const response = await aiService.getSkillRecommendations(currentProfession, currentSkills);

      if (response.success && response.data) {
        const skills = response.data.recommendedSkills || [];

        if (skills.length > 0) {
          const skillNames = skills.map(s => (typeof s === 'string' ? s : s.skill));
          onSkillsRecommended(skillNames);
          toast.success('Loaded related trade skills');
        } else {
          toast('No additional skill suggestions found right now');
        }
      }
    } catch (error) {
      console.error('Error getting skill suggestions:', error);
      toast.error(error.response?.data?.message || 'Failed to get suggestions');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={getRecommendations}
      disabled={loading}
      className="btn btn-outline btn-sm"
    >
      {loading ? (
        <>
          <FiLoader className="w-4 h-4 animate-spin" aria-hidden="true" />
          Loading...
        </>
      ) : (
        <>
          <FiPlusCircle className="w-4 h-4" aria-hidden="true" />
          Suggest related skills
        </>
      )}
    </button>
  );
};

export default AISkillRecommender;
