import React from "react";
import type { CapturedPhoto } from "../../types";
import { Sparkles } from "lucide-react";
import { ScreenFrame, PlaceholderPanel } from "./ScreenFrame";

interface ValidateScreenProps {
  photos: CapturedPhoto[];
  onBack: () => void;
  onContinue: () => void;
}

export const ValidateScreen: React.FC<ValidateScreenProps> = ({
  photos,
  onBack,
  onContinue,
}) => {
  return (
    <ScreenFrame
      title="Validate Your Photos"
      description="Each photo is checked for a visible, unobstructed component, sharpness, framing and a scale reference. The submission is then assessed as a whole, and you get specific instructions if anything needs to be recaptured."
      backLabel="Back to Capture"
      onBack={onBack}
      continueLabel="Continue to Measure"
      onContinue={onContinue}
    >
      <PlaceholderPanel
        icon={<Sparkles className="w-6 h-6" />}
        heading={`${photos.length} ${photos.length === 1 ? "photo" : "photos"} ready for validation`}
        body="Photo triage and submission assessment will run here with Firebase AI Logic: on-device first, with cloud escalation when the on-device answer is not good enough."
      />
    </ScreenFrame>
  );
};
