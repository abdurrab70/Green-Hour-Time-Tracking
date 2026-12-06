export default function BrandMark({ className = "" }) {
  return (
    <img
      className={`brand-mark-image ${className}`.trim()}
      src="/greenhour.svg"
      alt=""
      aria-hidden="true"
      draggable="false"
    />
  );
}
