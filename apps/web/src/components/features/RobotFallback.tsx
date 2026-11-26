export function RobotFallback() {
  return (
    <div className="feature-robot-fallback" aria-hidden="true">
      <div className="robot-static-antenna" />
      <div className="robot-static-head">
        <div className="robot-static-face">
          <i />
          <i />
          <span />
        </div>
      </div>
      <div className="robot-static-body">
        <span />
      </div>
      <div className="robot-static-arm robot-static-arm-left" />
      <div className="robot-static-arm robot-static-arm-right" />
      <div className="robot-static-shadow" />
    </div>
  );
}
