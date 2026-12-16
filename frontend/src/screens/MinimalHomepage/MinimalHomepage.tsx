import React from 'react';
import { Header, Footer } from '../../components/layout';
import { HeroSection } from './sections/HeroSection';
import { ReadingPreviewSection } from './sections/ReadingPreviewSection';
import { PhonicsPreviewSection } from './sections/PhonicsPreviewSection';
import { CallToActionSection } from './sections/CallToActionSection';

export const MinimalHomepage: React.FC = () => {
  return (
    <div className="bg-background font-body text-on-surface antialiased min-h-screen flex flex-col">
      <Header />
      <main className="w-full pt-20 flex-1 flex flex-col">
        <HeroSection />
        <ReadingPreviewSection />
        <PhonicsPreviewSection />
        <CallToActionSection />
      </main>
      <Footer className="mt-0" />
    </div>
  );
};
