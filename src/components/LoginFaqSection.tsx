import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { VISIBLE_FAQ_ITEMS } from '../utils/seo.ts';

interface LoginFaqSectionProps {
  isDedicatedFaqRoute?: boolean;
  heading?: string;
  subheading?: string;
  items?: Array<{ question: string; answer: string }>;
}

export const LoginFaqSection: React.FC<LoginFaqSectionProps> = ({
  isDedicatedFaqRoute = false,
  heading = 'Questions, answered',
  subheading = 'Everything you need to know about our services, delivery times, and reseller platform.',
  items,
}) => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const faqList = items && items.length > 0 ? items : VISIBLE_FAQ_ITEMS;

  const toggleFaq = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section
      id="faq-section"
      aria-labelledby="faq-section-heading"
      className="w-full py-10 sm:py-20 px-4 sm:px-6 border-t border-[#EAE3D2] relative z-10 box-border"
    >
      <div className="w-full max-w-3xl mx-auto relative z-10 box-border">
        {/* Section Heading */}
        <div className="text-center mb-10 sm:mb-12">
          {isDedicatedFaqRoute ? (
            <h1 id="faq-section-heading" className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-stone-900 font-display">
              {heading || 'Questions, answered'}
            </h1>
          ) : (
            <h2 id="faq-section-heading" className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-stone-900 font-display">
              {heading || 'Questions, answered'}
            </h2>
          )}
          <p className="text-xs sm:text-sm text-stone-600 mt-2.5 max-w-md mx-auto leading-relaxed">
            {subheading || 'Everything you need to know about our services, delivery times, and reseller platform.'}
          </p>
        </div>

        {/* Accordion List with subtle cream divider lines */}
        <div className="divide-y divide-[#EAE3D2] border-y border-[#EAE3D2]">
          {faqList.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={index} className="py-4 sm:py-5 transition-colors">
                <button
                  type="button"
                  onClick={() => toggleFaq(index)}
                  className="w-full flex items-center justify-between text-left group cursor-pointer py-1 min-h-[48px]"
                  aria-expanded={isOpen}
                >
                  <span
                    className={`text-sm sm:text-base font-bold text-stone-900 transition-colors group-hover:text-red-600 pr-4 ${
                      isOpen ? 'text-red-600' : ''
                    }`}
                  >
                    {faq.question}
                  </span>
                  <div
                    className={`p-1.5 rounded-xl transition-all flex-shrink-0 ${
                      isOpen
                        ? 'bg-red-50 text-red-600 shadow-xs'
                        : 'bg-[#F5F0E4] group-hover:bg-red-50 text-stone-500 group-hover:text-red-600'
                    }`}
                  >
                    <ChevronDown
                      className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-300 ${
                        isOpen ? 'rotate-180 text-red-600' : ''
                      }`}
                    />
                  </div>
                </button>

                {isOpen && (
                  <div className="overflow-hidden animate-ui-fade-in">
                    <p className="text-xs sm:text-sm text-stone-600 font-normal leading-relaxed pt-3 pb-1">
                      {faq.answer}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
