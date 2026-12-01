export default function InfoCard({
    icon,
    title,
    children,
    danger = false,
    dashed = false,
    id,
}: {
    id?: string;
    icon: string;
    title: string;
    children: React.ReactNode;
    danger?: boolean;
    dashed?: boolean;
}) {
    return (
        <section
            id={id}
            className={`scroll-mt-24 rounded-[10px] border p-6 sm:px-7 sm:pb-8 sm:pt-[33px] ${danger ? "border-red" : "apply-line"} ${dashed ? "border-dashed" : ""}`}
        >
            <div className="mb-6 flex items-center gap-5">
                <i
                    className={`bx ${icon} text-2xl ${danger ? "text-red" : "text-beige"}`}
                    aria-hidden="true"
                />
                <h2 className="text-xl font-bold leading-[0.95] text-typography-1">
                    {title}
                </h2>
            </div>
            {/* body lines up under the heading, past the icon */}
            <div className="space-y-4 text-[13px] font-medium leading-[1.3] text-typography-2 sm:pl-11 [&_p]:text-[13px] [&_p]:leading-[1.3]">
                {children}
            </div>
        </section>
    );
}
