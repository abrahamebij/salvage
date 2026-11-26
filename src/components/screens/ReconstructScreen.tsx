import React from "react";
import { Layers } from "lucide-react";
import { ScreenFrame, PlaceholderPanel } from "./ScreenFrame";

interface ReconstructScreenProps {
  onBack: () => void;
  onContinue: () => void;
}

export const ReconstructScreen: React.FC<ReconstructScreenProps> = ({
  onBack,
  onContinue,
}) => {
  return (
    <ScreenFrame
      title="Reconstruct the Model"
      description="The best photo or photos are sent to the reconstruction provider as a background job. Reconstruction can take minutes, so progress, failure and retry are shown here."
      backLabel="Back to Measure"
      onBack={onBack}
      continueLabel="Continue to Preview"
      onContinue={onContinue}
    >
      <PlaceholderPanel
        icon={<Layers className="w-6 h-6" />}
        heading="No reconstruction provider connected"
        body="The whole flow will first run against a bundled sample model. A live provider is connected later, once it has been chosen and approved."
      />
    </ScreenFrame>
  );
};
