'use client';
import { PageHeader } from '@/components/general/page-header';

import React from 'react';
import { ReportSettings } from '@/components/settings/report-settings';
import { FileText } from 'lucide-react';

export default function ReportLayoutPage() {
  return (
    <div className="flex-1 flex flex-col bg-background transition-colors duration-300 scroll-smooth min-h-screen">
      <div className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border px-6 h-16 shrink-0 flex items-center justify-between">
        <PageHeader title="Report Layout Design" icon={FileText} />
      </div>
      <div className="flex-1 p-4 md:p-6 w-full pb-32">
        <ReportSettings />
      </div>
    </div>
  );
}
