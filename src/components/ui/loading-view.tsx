import SwirlingEffectSpinner from "./spinner";

const LoadingView = () => (
  <div className="absolute inset-0 flex items-center justify-center">
    <SwirlingEffectSpinner className="h-16 w-16" />
  </div>
);

export default LoadingView;