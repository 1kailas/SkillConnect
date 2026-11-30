import toast from 'react-hot-toast';

export const showApplyError = (error, navigate) => {
  const message = error.response?.data?.message || 'Failed to submit application';
  if (message === 'A verified certificate is required before applying to jobs') {
    toast((t) => (
      <span className="flex flex-col gap-2 text-sm">
        <span>{message}</span>
        <button
          type="button"
          className="rounded-lg bg-primary-700 px-3 py-2 font-semibold text-white"
          onClick={() => {
            toast.dismiss(t.id);
            navigate('/dashboard/worker/certificates');
          }}
        >
          Upload certificate
        </button>
      </span>
    ), { duration: 7000 });
    return;
  }
  toast.error(message);
};
