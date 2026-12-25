/** Over a group of figures on the score card, and where they're from. */
const FactsHeading = ({ title, note }: { title: string; note?: string }) => (
    <div className="flex items-baseline justify-between gap-3 pb-2.5">
        <h3 className="font-display text-base font-semibold text-content">
            {title}
        </h3>
        {note && (
            <span className="text-label-sm text-content-muted">{note}</span>
        )}
    </div>
);

export default FactsHeading;
