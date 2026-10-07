type SkeletonProps = {
  width: string;
  height: string;
};

// A shimmering placeholder for content that is still loading. Hidden from screen readers;
// the loading screen announces itself once instead.
export function Skeleton({ width, height }: SkeletonProps) {
  return <span aria-hidden="true" className="tl-skeleton" style={{ width, height }} />;
}
