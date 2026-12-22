import React from 'react';

export interface StatItem {
  id: string;
  value: string | number;
  label: string;
}

interface LoginStatsSectionProps {
  stats?: {
    ordersDelivered?: string | number;
    registeredUsers?: string | number;
    activeServices?: string | number;
    ordersToday?: string | number;
  };
  labels?: {
    ordersDelivered?: string;
    registeredUsers?: string;
    activeServices?: string;
    ordersToday?: string;
  };
}

export const LoginStatsSection: React.FC<LoginStatsSectionProps> = ({ stats, labels }) => {
  const statItems: StatItem[] = [
    {
      id: 'orders-delivered',
      value: stats?.ordersDelivered ?? '25,000',
      label: labels?.ordersDelivered || 'Orders delivered',
    },
    {
      id: 'registered-users',
      value: stats?.registeredUsers ?? '10,000',
      label: labels?.registeredUsers || 'Registered users',
    },
    {
      id: 'active-services',
      value: stats?.activeServices ?? '2,487',
      label: labels?.activeServices || 'Active services',
    },
    {
      id: 'orders-today',
      value: stats?.ordersToday ?? '1,188',
      label: labels?.ordersToday || 'Orders today',
    },
  ];

  return (
    <section aria-labelledby="stats-heading" className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 sm:mt-10 mb-8 sm:mb-12">
      <h2 id="stats-heading" className="sr-only">YouthSMM Platform Statistics</h2>
      {/* Container Card with soft shadow and sleek borders */}
      <div className="bg-[#FFFDF9] sm:bg-[#FFFDF9]/95 sm:backdrop-blur-sm border border-[#EAE3D2] rounded-2xl sm:rounded-3xl shadow-[0_10px_35px_-8px_rgba(160,140,110,0.1)] overflow-hidden transition-shadow duration-300 hover:shadow-[0_16px_40px_-8px_rgba(160,140,110,0.15)]">
        {/* Responsive Grid: 2x2 on Mobile/Tablet, 4x1 on Desktop with thin divider lines */}
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {statItems.map((item, index) => (
            <div
              key={item.id}
              className={`flex flex-col items-center justify-center p-5 sm:p-7 md:p-8 text-center transition-colors duration-200 hover:bg-[#FAF7EE]/50 ${
                index % 2 === 0 ? 'border-r border-[#EAE3D2]' : ''
              } ${
                index < 2 ? 'border-b border-[#EAE3D2] lg:border-b-0' : ''
              } ${
                index === 1 ? 'lg:border-r lg:border-[#EAE3D2]' : ''
              }`}
            >
              {/* Large Bold Number */}
              <span className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-stone-900 font-display tracking-tight leading-none mb-1.5 sm:mb-2">
                {item.value}
              </span>
              {/* Smaller Stone Label */}
              <span className="text-xs sm:text-sm font-medium text-stone-500 tracking-normal">
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
