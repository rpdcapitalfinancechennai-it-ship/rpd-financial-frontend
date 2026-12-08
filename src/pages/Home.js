import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import './Home.css';
import { API } from "../api";
import useAuthToken from "../hooks/useAuthToken";

const SERVICE_OPTIONS = ["Loans", "Enterprises", "Travel Zone", "Insurance"];

const Home = () => {
  const token = useAuthToken();
  const services = [
    {
      title: 'Loans',
      path: '/business-loans',
      icon: '🏦',
      description: 'For individuals & businesses needing funds.',
      cta: 'View loan options',
      color: '#FCD34D'
    },
    {
      title: 'Enterprises',
      path: '/enterprises',
      icon: '🏢',
      description: 'For retailers & bulk buyers of groceries.',
      cta: 'Explore wholesale supply',
      color: '#D97706'
    },
    {
      title: 'Insurance',
      path: '/insurance-plan',
      icon: '🛡️',
      description: 'For vehicle & health coverage seekers.',
      cta: 'Check insurance plans',
      color: '#B45309'
    },
    {
      title: 'Travel Zone',
      path: '/travel-zone',
      icon: '✈️',
      description: 'For leisure & group travelers.',
      cta: 'Explore destinations',
      color: '#F59E0B'
    }
  ];

  const [form, setForm] = useState({ name: '', email: '', phone: '', service: '', message: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null); // null | 'success' | 'error' — feedback banner only
  const [isSubmitting, setIsSubmitting] = useState(false); // request-in-flight lock, kept separate from status
  // Reused across retries of the same attempt so a lost response + resubmit
  // doesn't create a duplicate enquiry server-side; a fresh one is issued
  // only after an attempt actually succeeds.
  const [submissionId, setSubmissionId] = useState(() => crypto.randomUUID());

  // Pre-fill from a service page's enquiry link, e.g. /?service=Loans&message=...#contact
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const service = params.get('service');
    const message = params.get('message');
    if ((service && SERVICE_OPTIONS.includes(service)) || message) {
      setForm(f => ({
        ...f,
        service: (service && SERVICE_OPTIONS.includes(service)) ? service : f.service,
        message: message || f.message,
      }));
    }
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    setErrors(errs => ({ ...errs, [name]: undefined }));
    setStatus(null);
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Please enter your name';
    if (!form.email.trim()) errs.email = 'Please enter your email';
    else if (!/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Enter a valid email address';
    if (!SERVICE_OPTIONS.includes(form.service)) errs.service = 'Please select a service';
    if (!form.message.trim()) errs.message = 'Please enter a message';
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return; // guards against a second submit firing while the first is still in flight

    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setIsSubmitting(true);
    try {
      const res = await fetch(`${API}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, submissionId }),
      });

      const data = await res.json();

      if (data.success) {
        setStatus('success');
        setForm({ name: '', email: '', phone: '', service: '', message: '' });
        setSubmissionId(crypto.randomUUID()); // next enquiry gets its own id
      } else {
        setStatus('error');
      }
    } catch (error) {
      setStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };


  return (
    <div className="home-container">
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">
            Your Complete <span className="gradient-text">Financial</span> Partner
          </h1>
          <p className="hero-subtitle">
            Loans • Enterprises • Insurance • Travel Solutions
          </p>
          <div className="hero-stats">
            <div className="stat-item">
              <div className="stat-number">100+</div>
              <div className="stat-label">Happy Customers</div>
            </div>
            <div className="stat-item">
              <div className="stat-number">₹5L+</div>
              <div className="stat-label">Loans Processed</div>
            </div>
          </div>
          <div className="hero-buttons">
            {!token && <a href="#services" className="btn btn-primary">Explore Services</a>}
            <a href="#contact" className="btn btn-secondary">Contact Us</a>
          </div>
        </div>
        <div className="hero-image">
          <img src="/images/hero-image.jpg" 
               alt="RPD Capital Finance" 
               className="hero-img" />
        </div>
      </section>

      {/* Services Section — hidden for signed-in staff: every card below
          links to a page the reverse guard will bounce them away from */}
      {!token && (
        <section className="services-section" id="services">
          <div className="container">
            <h2 className="section-title">Our Premium Services</h2>
            <div className="services-grid">
              {services.map((service, index) => (
                <Link key={index} to={service.path} className="service-card" style={{'--card-color': service.color}}>
                  <div className="service-icon-wrapper">
                    <div className="service-icon" style={{backgroundColor: `${service.color}20`}}>
                      <span>{service.icon}</span>
                    </div>
                  </div>
                  <h3 className="service-title">{service.title}</h3>
                  <p className="service-desc">{service.description}</p>
                  <span className="service-cta">{service.cta} →</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Contact Section - Updated with RPD Capital Finance Details */}
      <section className="contact-section" id="contact">
        <div className="container">
          <h2 className="section-title">Get In Touch</h2>
          <div className="contact-grid">
            <div className="contact-details">
              <div className="contact-card featured">
                <div className="contact-icon">📍</div>
                <h3>RPD Capital Finance</h3>
                <div className="address">
                  <p>Plot No.328LA, S Kolathur Main Road,</p>
                  <p>Viduthalai Nagar, Kovilambakkam,</p>
                  <p><strong>Chennai – 600129</strong></p>
                </div>
              </div>
              <div className="contact-card">
                <div className="contact-icon">📞</div>
                <h3>Phone</h3>
                <p><a href="tel:+919663316054">+91 96633 16054</a></p>
              </div>
              <div className="contact-card">
                <div className="contact-icon">✉️</div>
                <h3>Email</h3>
                <p><a href="mailto:rpdcapitalfinancechennai@gmail.com">rpdcapitalfinancechennai@gmail.com</a></p>
              </div>
            </div>
            <div className="contact-form-container">
             <form className="contact-form" onSubmit={handleSubmit} noValidate>
                  <div className="form-group">
                    <label htmlFor="contact-name">Your Name</label>
                    <input
                      id="contact-name"
                      type="text"
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      disabled={isSubmitting}
                      aria-invalid={!!errors.name}
                      aria-describedby={errors.name ? "contact-name-error" : undefined}
                    />
                    {errors.name && <span id="contact-name-error" className="field-error">{errors.name}</span>}
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="contact-email">Your Email</label>
                      <input
                        id="contact-email"
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={handleChange}
                        disabled={isSubmitting}
                        aria-invalid={!!errors.email}
                        aria-describedby={errors.email ? "contact-email-error" : undefined}
                      />
                      {errors.email && <span id="contact-email-error" className="field-error">{errors.email}</span>}
                    </div>
                    <div className="form-group">
                      <label htmlFor="contact-phone">Your Phone</label>
                      <input
                        id="contact-phone"
                        type="tel"
                        name="phone"
                        value={form.phone}
                        onChange={handleChange}
                        disabled={isSubmitting}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label htmlFor="contact-service">Select Service Required</label>
                    <select
                      id="contact-service"
                      name="service"
                      value={form.service}
                      onChange={handleChange}
                      disabled={isSubmitting}
                      aria-invalid={!!errors.service}
                      aria-describedby={errors.service ? "contact-service-error" : undefined}
                    >
                      <option value="">Select Service Required</option>
                      {SERVICE_OPTIONS.map(option => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                    {errors.service && <span id="contact-service-error" className="field-error">{errors.service}</span>}
                  </div>
                  <div className="form-group">
                    <label htmlFor="contact-message">Your Message</label>
                    <textarea
                      id="contact-message"
                      name="message"
                      value={form.message}
                      onChange={handleChange}
                      rows="4"
                      disabled={isSubmitting}
                      aria-invalid={!!errors.message}
                      aria-describedby={errors.message ? "contact-message-error" : undefined}
                    ></textarea>
                    {errors.message && <span id="contact-message-error" className="field-error">{errors.message}</span>}
                  </div>
                  <button type="submit" className="btn btn-primary full-width" disabled={isSubmitting}>
                    {isSubmitting ? 'Sending...' : 'Send Message'}
                  </button>
                  <div aria-live="polite">
                    {status === 'success' && (
                      <p className="form-status success">Thanks — we've received your enquiry and will get back to you soon.</p>
                    )}
                    {status === 'error' && (
                      <p className="form-status error">Something went wrong sending your message. Please try again, or call us directly.</p>
                    )}
                  </div>
              </form>

            </div>
          </div>
          
          {/* RPD Capital Finance Exact Location Map */}
          <div className="map-wrapper">
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d3888.3989371791895!2d80.200328!3d12.946305!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3a525d9a2d96cf69%3A0x7f148c8f38a45e2!2sRPD%20Capital%20Finance!5e0!3m2!1sen!2sin!4v1769608108151!5m2!1sen!2sin"
              width="100%"
              style={{border:0}}
              allowFullScreen=""
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="RPD Capital Finance - Kovilambakkam, Chennai"
              className="location-map"
            />
          </div>
        </div>
      </section>

      {/* Footer - Updated with RPD Capital Finance */}
      <footer className="footer">
        <div className="footer-container">
          {/* <div className="footer-content">
            <div className="footer-brand">
              <h3>RPD Capital Finance</h3>
              <p>Complete financial solutions for modern India</p>
              <div className="footer-contact">
                <p><strong>📍 Plot No.328LA, S Kolathur Main Road, Viduthalai Nagar, Kovilambakkam, Chennai – 600129</strong></p>
                <p>📞 <a href="tel:+919663316054">+91 96633 16054</a></p>
                <p>✉️ <a href="mailto:rpdcapitalfinancechennai@gmail.com">rpdcapitalfinancechennai@gmail.com</a></p>
              </div>
            </div>
            <div className="footer-links">
              <div className="footer-column">
                <h4>Services</h4>
                <ul>
                  <li><Link to="/loan">Loans</Link></li>
                  <li><Link to="/fixed-deposit">Fixed Deposit</Link></li>
                  <li><Link to="/chit">Chit Funds</Link></li>
                  <li><Link to="/insurance-plan">Insurance</Link></li>
                </ul>
              </div>
              <div className="footer-column">
                <h4>Enterprises</h4>
                <ul>
                  <li><Link to="/enterprises">RPD Enterprises</Link></li>
                  <li><Link to="/travel-zone">Travel Zone</Link></li>
                </ul>
              </div>
              <div className="footer-column">
                <h4>Company</h4>
                <ul>
                  <li><Link to="/service">Services</Link></li>
                  <li><Link to="/about">About</Link></li>
                  <li><Link to="/contact">Contact</Link></li>
                </ul>
              </div>
            </div>
          </div> */}
          <div className="footer-bottom">
            <p>&copy; 2026 RPD Capital Finance. All rights reserved. Plot No.328LA, S Kolathur Main Road, Viduthalai Nagar, Kovilambakkam, Chennai – 600129.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
