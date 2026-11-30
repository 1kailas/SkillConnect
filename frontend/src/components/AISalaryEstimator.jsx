import { useState } from 'react';
import { FiDollarSign, FiLoader, FiTrendingUp } from 'react-icons/fi';
import toast from 'react-hot-toast';
import aiService from '../services/aiService';

const AISalaryEstimator = ({ profession, skills = [], experience = 0, location = 'Kerala' }) => {
  const [loading, setLoading] = useState(false);
  const [estimation, setEstimation] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  const estimateSalary = async () => {
    if (!profession) {
      toast.error('Profession is required');
      return;
    }

    setLoading(true);
    try {
      const response = await aiService.estimateSalary(profession, skills, experience, location);

      if (response.success && response.data) {
        setEstimation(response.data);
        setShowDetails(true);
      }
    } catch (error) {
      console.error('Error estimating salary:', error);
      toast.error(error.response?.data?.message || 'Failed to estimate rate');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={estimateSalary}
        disabled={loading}
        className="btn btn-outline btn-sm"
      >
        {loading ? (
          <>
            <FiLoader className="w-4 h-4 animate-spin" aria-hidden="true" />
            Checking local rates...
          </>
        ) : (
          <>
            <FiDollarSign className="w-4 h-4" aria-hidden="true" />
            Check Kerala wage benchmark
          </>
        )}
      </button>

      {showDetails && estimation && (
        <div className="bg-stone-50 rounded-xl p-5 border border-stone-200 space-y-4">
          <div className="flex items-center gap-2">
            <FiTrendingUp className="w-5 h-5 text-primary-700" aria-hidden="true" />
            <h3 className="text-base font-heading font-bold text-stone-900">Estimated Rate Range</h3>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 tabular-nums">
            <div className="bg-white rounded-lg p-3.5 border border-stone-200">
              <p className="text-xs text-stone-500 mb-0.5">Typical Hourly Rate</p>
              <p className="text-xl font-bold text-stone-900">
                ₹{estimation.hourlyRate?.min || 0} – ₹{estimation.hourlyRate?.max || 0}
              </p>
              <p className="text-xs text-stone-500 mt-0.5">per hour</p>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-stone-200">
              <p className="text-xs text-stone-500 mb-0.5">Typical Monthly Rate</p>
              <p className="text-xl font-bold text-primary-800">
                ₹{estimation.monthlyRate?.min || 0} – ₹{estimation.monthlyRate?.max || 0}
              </p>
              <p className="text-xs text-stone-500 mt-0.5">per month</p>
            </div>
          </div>

          {estimation.factors && estimation.factors.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1.5">Factors Considered</p>
              <ul className="list-disc list-inside space-y-1 text-sm text-stone-700">
                {estimation.factors.map((factor, idx) => (
                  <li key={idx}>{factor}</li>
                ))}
              </ul>
            </div>
          )}

          {estimation.marketInsights && (
            <div className="bg-white border border-stone-200 rounded-lg p-3 text-sm text-stone-700">
              <span className="font-semibold text-stone-900">Local Context: </span>
              {estimation.marketInsights}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AISalaryEstimator;
