import React, { useState } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import AboutSection from './components/AboutSection';
import ProductLines from './components/ProductLines';
import CarbonSelector from './components/CarbonSelector';
import Applications from './components/Applications';
import ContactSection from './components/ContactSection';
import Footer from './components/Footer';

export default function App() {
  const [prefilledQuote, setPrefilledQuote] = useState(null);

  const handleQuoteSelection = (payload) => {
    setPrefilledQuote({ ...payload, _ts: Date.now() });
    const contactEl = document.getElementById('contato');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="qm-app">
      <Navbar />
      <main>
        <Hero />
        <AboutSection />
        <ProductLines onSelectProductForQuote={handleQuoteSelection} />
        <CarbonSelector onApplyRecommendation={handleQuoteSelection} />
        <Applications />
        <ContactSection prefilledQuote={prefilledQuote} />
      </main>
      <Footer />
    </div>
  );
}
