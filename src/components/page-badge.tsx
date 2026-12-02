type Props = {
  page: number;
};

export default function PageBadge({ page }: Props) {
  return (
    <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-ink-500">
      p.{page}
    </span>
  );
}
