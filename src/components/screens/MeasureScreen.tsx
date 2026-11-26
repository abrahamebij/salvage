import React from "react";
import { Ruler } from "lucide-react";
import { ScreenFrame, PlaceholderPanel } from "./ScreenFrame";

interface MeasureScreenProps {
  onBack: () => void;
  onContinue: () => void;
}

export const MeasureScreen: React.FC<MeasureScreenProps> = ({
  onBack,
  onContinue,
}) => {
  return (
    <ScreenFrame
      title="Enter Real Measurements"
      description="Photographs cannot give exact sizes. Enter the dimensions you measured and the size of the reference object in your photos. Every dimension comes from you, never from the AI."
      backLabel="Back to Validate"
      onBack={onBack}
      continueLabel="Continue to Reconstruct"
      onContinue={onContinue}
    >
      <PlaceholderPanel
        icon={<Ruler className="w-6 h-6" />}
        heading="Measurement entry"
        body="Dimensions with a unit, what was measured, and how it was measured (caliper, ruler or tape), plus the reference object and its real size, will be entered here."
      />
    </ScreenFrame>
  );
};
