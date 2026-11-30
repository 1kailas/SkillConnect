import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiSearch, FiCheckCircle, FiXCircle, FiClock, FiAward, FiCalendar, FiUser, FiFileText } from 'react-icons/fi';
import api from '../lib/axios';
import { formatDate } from '../utils/date';

const CertificateVerification = () => {
  const [searchParams] = useSearchParams();
  const [certificateId, setCertificateId] = useState(searchParams.get('id') || '');
  const [verificationResult, setVerificationResult] = useState(null);
  const [rateLimited, setRateLimited] = useState(false);
  const [loading, setLoading] = useState(false);

  const runVerification = async (idToCheck) => {
    const trimmed = idToCheck.trim();
    if (!trimmed) return;
    setLoading(true);
    setRateLimited(false);
    try {
      const { data } = await api.get(`/certificates/verify/${encodeURIComponent(trimmed)}`);
      setVerificationResult(data.data || { valid: false });
    } catch (error) {
      if (error.response?.status === 429) {
        setVerificationResult(null);
        setRateLimited(true);
      } else {
        setVerificationResult({ valid: false, notFound: true });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const queryId = searchParams.get('id');
    if (queryId) {
      setCertificateId(queryId);
      runVerification(queryId);
    }
  }, [searchParams]);

  const handleVerify = async (e) => {
    e.preventDefault();
    await runVerification(certificateId);
  };

  return (
    <div className="py-10 sm:py-12 min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-heading font-bold text-stone-900 mb-2">Certificate Verification Registry</h1>
          <p className="text-stone-600 text-sm sm:text-base">Enter the exact certificate or registration number to check verified registry details. Certificate titles and partial numbers do not match.</p>
        </div>

        <div className="card mb-6">
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label htmlFor="verify-cert-id" className="label">Certificate or registration number</label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" aria-hidden="true" />
                  <input id="verify-cert-id" type="text" value={certificateId} onChange={(e) => setCertificateId(e.target.value)} className="input pl-10" placeholder="e.g., KEI-2020-9481" required />
                </div>
                <button type="submit" className="btn btn-primary shrink-0" disabled={loading}>{loading ? 'Checking…' : 'Check Certificate'}</button>
              </div>
            </div>
          </form>

          {rateLimited && (
            <div className="mt-6 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
              <FiClock className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <h2 className="font-heading font-bold text-amber-950">Too many checks</h2>
                <p className="text-sm text-amber-800">Please wait a few minutes before checking another certificate.</p>
              </div>
            </div>
          )}

          {verificationResult && (
            <div className="mt-6 border-t border-stone-200 pt-6">
              {verificationResult.valid ? (
                <div className="space-y-5">
                  <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                    <FiCheckCircle className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" aria-hidden="true" />
                    <div>
                      <h2 className="font-heading font-bold text-emerald-950">Certificate Verified</h2>
                      <p className="text-sm text-emerald-800">This exact certificate number is verified in the SkillConnect registry.</p>
                    </div>
                  </div>

                  <div className="grid gap-4 text-sm sm:grid-cols-2">
                    <div className="rounded-lg border border-stone-200 bg-stone-50 p-3"><div className="mb-1 flex items-center gap-1.5 text-xs text-stone-500"><FiFileText aria-hidden="true" /> Certificate Title</div><p className="font-semibold text-stone-900">{verificationResult.name}</p></div>
                    <div className="rounded-lg border border-stone-200 bg-stone-50 p-3"><div className="mb-1 flex items-center gap-1.5 text-xs text-stone-500"><FiUser aria-hidden="true" /> Holder</div><p className="font-semibold text-stone-900">{verificationResult.holderName}</p><p className="text-xs text-stone-600">{verificationResult.holderProfession}</p></div>
                    <div className="rounded-lg border border-stone-200 bg-stone-50 p-3"><div className="mb-1 flex items-center gap-1.5 text-xs text-stone-500"><FiAward aria-hidden="true" /> Issuing Authority</div><p className="font-semibold text-stone-900">{verificationResult.issuer}</p></div>
                    <div className="rounded-lg border border-stone-200 bg-stone-50 p-3"><div className="mb-1 flex items-center gap-1.5 text-xs text-stone-500"><FiCalendar aria-hidden="true" /> Issue / Expiry</div><p className="font-semibold tabular-nums text-stone-900">{formatDate(verificationResult.issueDate) || 'Not provided'} — {formatDate(verificationResult.expiryDate) || 'No expiry'}</p></div>
                  </div>

                  <div className="flex flex-col gap-3 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs tabular-nums text-stone-600 sm:flex-row sm:items-center sm:justify-between">
                    <span><strong>Registry ID:</strong> {verificationResult.id} · Verified {formatDate(verificationResult.verifiedDate) || 'recently'}</span>
                    {verificationResult.workerId && <Link className="font-semibold text-primary-700 hover:underline" to={`/workers/${verificationResult.workerId}`}>View worker profile</Link>}
                  </div>
                </div>
              ) : verificationResult.expired ? (
                <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <FiClock className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" aria-hidden="true" />
                  <div>
                    <h2 className="font-heading font-bold text-amber-950">This certificate has expired</h2>
                    <p className="text-sm text-amber-800"><strong>{verificationResult.name}</strong> ({verificationResult.id}) expired on {formatDate(verificationResult.expiryDate) || 'an earlier date'}. Holder details are not shown for expired records.</p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4">
                  <FiXCircle className="mt-0.5 h-6 w-6 shrink-0 text-rose-700" aria-hidden="true" />
                  <div>
                    <h2 className="font-heading font-bold text-rose-950">No verified certificate found</h2>
                    <p className="text-sm text-rose-800">The number must match exactly. Pending, rejected, revoked or unverified certificates are not listed in the public registry.</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="mb-3 font-heading font-bold text-stone-900">How verification works</h2>
          <ol className="list-inside list-decimal space-y-2 text-sm text-stone-700">
            <li>Ask the worker for their exact certificate number or use the certificate link on their public profile.</li>
            <li>Enter the complete number above. The registry intentionally does not search by worker, title or partial number.</li>
            <li>Only administrator-approved, currently valid credentials show holder details.</li>
          </ol>
        </div>
      </div>
    </div>
  );
};

export default CertificateVerification;
