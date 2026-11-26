import React from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

interface ScreenFrameProps {
  title: string;
  description: string;
  children: React.ReactNode;
  backLabel?: string;
  onBack?: () => void;
  continueLabel: string;
  onContinue: () => void;
  continueDisabled?: boolean;
}

/** Shared layout for the workflow screens: heading, body, and back / continue controls. */
export const ScreenFrame: React.FC<ScreenFrameProps> = ({
  title,
  description,
  children,
  backLabel,
  onBack,
  continueLabel,
  onContinue,
  continueDisabled = false,
}) => {
  return (
    <div className="max-w-4xl mx-auto py-10 px-4 sm:px-6 w-full">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-[#f4f4f6]">
          {title}
        </h1>
        <p className="mt-2 text-sm text-[#9ea3b0] max-w-2xl">{description}</p>
      </div>

      {children}

      <div className="mt-8 flex items-center justify-between">
        {onBack ? (
          <button
            onClick={onBack}
            className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-medium rounded text-[#9ea3b0] hover:text-[#f4f4f6] bg-[#212329] border border-[#2b2e37] hover:bg-[#2b2e37] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{backLabel ?? "Back"}</span>
          </button>
        ) : (
          <span />
        )}
        <button
          onClick={onContinue}
          disabled={continueDisabled}
          className="inline-flex items-center space-x-1.5 px-5 py-2 text-xs font-semibold rounded bg-[#f59e0b] text-[#121316] hover:bg-[#d97706] disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <span>{continueLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

interface PlaceholderPanelProps {
  icon: React.ReactNode;
  heading: string;
  body: string;
}

/** Placeholder body for a step whose implementation belongs to a later phase. */
export const PlaceholderPanel: React.FC<PlaceholderPanelProps> = ({
  icon,
  heading,
  body,
}) => (
  <div className="rounded-lg border border-[#2b2e37] bg-[#18191e] p-8 text-center space-y-4">
    <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20">
      {icon}
    </div>
    <h2 className="text-base font-semibold text-[#f4f4f6]">{heading}</h2>
    <p className="text-xs text-[#9ea3b0] max-w-md mx-auto leading-relaxed">
      {body}
    </p>
  </div>
);
