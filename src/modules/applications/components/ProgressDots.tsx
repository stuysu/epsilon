export default function ProgressDots({ step }: { step: 0 | 1 | 2 | 3 | 4 }) {
    if (step === 0) return null;
    return (
        <span
            role="img"
            aria-label={`Step ${step} of 4`}
            className="inline-flex gap-2.5"
        >
            {[1, 2, 3, 4].map((index) => (
                <span
                    key={index}
                    className={`h-[18px] w-[18px] rounded-full border border-beige ${index <= step ? "bg-beige" : ""}`}
                />
            ))}
        </span>
    );
}
