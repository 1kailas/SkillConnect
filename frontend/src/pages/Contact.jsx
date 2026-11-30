import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiPhone, FiMapPin, FiSend, FiClock, FiMessageSquare, FiUser, FiCheckCircle, FiAlertCircle, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../lib/axios';
import { SITE_CONTACT } from '../config/site';

const Contact = () => {
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState(null);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email';
    }
    if (formData.phone && !/^[+]?[\d\s-]{10,}$/.test(formData.phone)) {
      newErrors.phone = 'Please enter a valid phone number';
    }
    if (!formData.subject) newErrors.subject = 'Please select a subject';
    if (!formData.message.trim()) {
      newErrors.message = 'Message is required';
    } else if (formData.message.trim().length < 10) {
      newErrors.message = 'Message must be at least 10 characters';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error('Please fix the errors in the form');
      return;
    }
    
    setLoading(true);
    try {
      await api.post('/contact', formData);
      setSubmitted(true);
      toast.success("Message sent successfully! Our team will contact you soon.");
      setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (error) {
      console.error('Error sending contact message:', error);
      const msg = error.response?.data?.message || 'Failed to send message. Please try again.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const contactInfo = [
    { icon: FiMail, title: 'Email Us', content: SITE_CONTACT.email, link: `mailto:${SITE_CONTACT.email}` },
    { icon: FiPhone, title: 'Call Us', content: SITE_CONTACT.phoneDisplay, link: `tel:+91${SITE_CONTACT.phone}` },
    { icon: FiMapPin, title: 'Visit Us', content: SITE_CONTACT.address },
    { icon: FiClock, title: 'Working Hours', content: 'Mon - Sat: 9:00 AM - 6:00 PM IST' },
  ];

  const subjectOptions = [
    { value: '', label: 'Select a subject' },
    { value: 'general', label: 'General Inquiry' },
    { value: 'support', label: 'Technical Support' },
    { value: 'worker-help', label: 'Help Finding Work' },
    { value: 'employer-help', label: 'Help Hiring Workers' },
    { value: 'billing', label: 'Billing Question' },
    { value: 'partnership', label: 'Partnership Opportunity' },
    { value: 'feedback', label: 'Feedback & Suggestions' },
  ];

  const faqs = [
    { question: 'How do I register as a worker?', answer: 'Select "Create account", choose "Worker", and add your trade, city, hourly rate, and certificates.' },
    { question: 'Is there any registration fee?', answer: 'No. Registration is free for both workers and employers, with zero commission on pay.' },
    { question: 'How is certificate verification done?', answer: 'Workers submit ITI, Wireman, or trade certificates inside their dashboard for administrator document review before receiving a verified badge.' },
    { question: 'How do I contact a worker?', answer: 'Open any worker profile and use direct messaging, or post a job listing to receive applications.' },
    { question: 'What areas do you cover?', answer: 'SkillConnect serves cities and towns across Kerala including Kochi, Thiruvananthapuram, Kozhikode, Kottayam, Alappuzha, Kollam, and Thrissur.' },
  ];

  if (submitted) {
    return (
      <div className="py-16 min-h-screen flex items-center justify-center">
        <div className="card text-center max-w-md mx-4 p-8">
          <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-full flex items-center justify-center mx-auto mb-5">
            <FiCheckCircle className="w-8 h-8 text-emerald-700" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-heading font-bold text-stone-900 mb-2">Message Sent</h1>
          <p className="text-sm text-stone-600 mb-6 leading-relaxed">
            Thank you for reaching out. Our team will review your inquiry and reply within 24 hours.
          </p>
          <div className="space-y-2.5">
            <button type="button" onClick={() => setSubmitted(false)} className="btn btn-primary w-full">
              Send Another Message
            </button>
            <Link to="/" className="btn btn-outline w-full">Back to Home</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-10 sm:py-12 min-h-screen">
      <div className="container-custom">
        <div className="max-w-2xl mb-8">
          <h1 className="text-3xl font-heading font-bold text-stone-900 mb-2">Contact &amp; Support</h1>
          <p className="text-stone-600 text-sm sm:text-base">Have a question about hiring, verification, or your account? Send us a message below.</p>
        </div>

        {/* Contact Info Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          {contactInfo.map((info) => {
            const Icon = info.icon;
            return (
              <div key={info.title} className="card p-5">
                <div className="w-10 h-10 bg-stone-100 border border-stone-200 rounded-lg flex items-center justify-center mb-3">
                  <Icon className="w-5 h-5 text-primary-700" aria-hidden="true" />
                </div>
                <h2 className="font-heading font-bold text-sm text-stone-900 mb-1">{info.title}</h2>
                {info.link ? (
                  <a href={info.link} className="text-stone-600 text-sm hover:text-primary-800 break-words">{info.content}</a>
                ) : (
                  <p className="text-stone-600 text-sm">{info.content}</p>
                )}
              </div>
            );
          })}
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Contact Form */}
          <div className="card">
            <h2 className="text-xl font-heading font-bold text-stone-900 mb-6 flex items-center gap-2">
              <FiMessageSquare className="text-primary-700" aria-hidden="true" />
              Send us a Message
            </h2>
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div>
                <label htmlFor="name" className="label">Full Name <span className="text-red-500">*</span></label>
                <div className="relative">
                  <FiUser className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                  <input 
                    type="text" 
                    id="name"
                    name="name"
                    value={formData.name} 
                    onChange={handleChange} 
                    className={`input pl-12 ${errors.name ? 'border-red-500 focus:ring-red-500' : ''}`} 
                    placeholder="Your full name" 
                    aria-invalid={errors.name ? 'true' : 'false'}
                  />
                </div>
                {errors.name && <p className="mt-1 text-sm text-red-600 flex items-center gap-1"><FiAlertCircle className="w-4 h-4" /> {errors.name}</p>}
              </div>
              
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="email" className="label">Email Address <span className="text-red-500">*</span></label>
                  <div className="relative">
                    <FiMail className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                    <input 
                      type="email" 
                      id="email"
                      name="email"
                      value={formData.email} 
                      onChange={handleChange} 
                      className={`input pl-12 ${errors.email ? 'border-red-500 focus:ring-red-500' : ''}`} 
                      placeholder="your@email.com"
                      aria-invalid={errors.email ? 'true' : 'false'}
                    />
                  </div>
                  {errors.email && <p className="mt-1 text-sm text-red-600 flex items-center gap-1"><FiAlertCircle className="w-4 h-4" /> {errors.email}</p>}
                </div>
                <div>
                  <label htmlFor="phone" className="label">Phone Number</label>
                  <div className="relative">
                    <FiPhone className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                    <input 
                      type="tel" 
                      id="phone"
                      name="phone"
                      value={formData.phone} 
                      onChange={handleChange} 
                      className={`input pl-12 ${errors.phone ? 'border-red-500 focus:ring-red-500' : ''}`} 
                      placeholder="+91 98765 43210" 
                    />
                  </div>
                  {errors.phone && <p className="mt-1 text-sm text-red-600 flex items-center gap-1"><FiAlertCircle className="w-4 h-4" /> {errors.phone}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="subject" className="label">Subject <span className="text-red-500">*</span></label>
                <select 
                  id="subject"
                  name="subject"
                  value={formData.subject} 
                  onChange={handleChange} 
                  className={`input ${errors.subject ? 'border-red-500 focus:ring-red-500' : ''}`}
                  aria-invalid={errors.subject ? 'true' : 'false'}
                >
                  {subjectOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                {errors.subject && <p className="mt-1 text-sm text-red-600 flex items-center gap-1"><FiAlertCircle className="w-4 h-4" /> {errors.subject}</p>}
              </div>

              <div>
                <label htmlFor="message" className="label">Message <span className="text-red-500">*</span></label>
                <textarea 
                  id="message"
                  name="message"
                  value={formData.message} 
                  onChange={handleChange} 
                  className={`input min-h-[150px] resize-none ${errors.message ? 'border-red-500 focus:ring-red-500' : ''}`} 
                  placeholder="How can we help you? Please describe your question in detail..."
                  aria-invalid={errors.message ? 'true' : 'false'}
                />
                {errors.message && <p className="mt-1 text-sm text-red-600 flex items-center gap-1"><FiAlertCircle className="w-4 h-4" /> {errors.message}</p>}
                <p className="mt-1 text-sm text-slate-500">{formData.message.length}/500 characters</p>
              </div>

              <button type="submit" disabled={loading} className="btn btn-primary w-full py-3 text-lg">
                {loading ? (
                  <><div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div> Sending...</>
                ) : (
                  <><FiSend /> Send Message</>
                )}
              </button>
            </form>
          </div>

          {/* FAQ Section */}
          <div className="space-y-6">
            <div className="card">
              <h2 className="text-xl font-heading font-bold text-stone-900 mb-5">Frequently Asked Questions</h2>
              <div className="space-y-3">
                {faqs.map((faq, index) => (
                  <div key={index} className="border border-slate-200 rounded-lg overflow-hidden">
                    <button
                      onClick={() => setExpandedFaq(expandedFaq === index ? null : index)}
                      className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-50 transition-colors"
                      aria-expanded={expandedFaq === index}
                    >
                      <span className="font-semibold text-slate-900 pr-4">{faq.question}</span>
                      {expandedFaq === index ? (
                        <FiChevronUp className="w-5 h-5 text-primary-600 flex-shrink-0" />
                      ) : (
                        <FiChevronDown className="w-5 h-5 text-slate-400 flex-shrink-0" />
                      )}
                    </button>
                    <AnimatePresence>
                      {expandedFaq === index && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <p className="px-4 pb-4 text-slate-600 leading-relaxed">{faq.answer}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </div>
            </div>

            {/* Urgent Help Card */}
            <div className="card bg-stone-50">
              <h3 className="text-lg font-heading font-bold text-stone-900 mb-1.5">Phone Support</h3>
              <p className="text-sm text-stone-600 mb-4">
                Available Monday to Saturday, 9:00 AM – 6:00 PM IST.
              </p>
              <a href={`tel:+91${SITE_CONTACT.phone}`} className="btn btn-outline w-full">
                <FiPhone aria-hidden="true" /> Call {SITE_CONTACT.phoneDisplay}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Contact;
