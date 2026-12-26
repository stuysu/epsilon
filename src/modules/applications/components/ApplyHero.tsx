import { supabase } from "../../../lib/supabaseClient";
import { ApplySettings } from "../types";
import { display } from "./common";
export default function ApplyHero() {
    return (
        <header className="apply-hero relative isolate px-6 py-12 text-center sm:py-28">
            <img
                className="mx-auto mb-5 h-16 w-16 object-contain sm:mb-7 sm:h-20 sm:w-20"
                src="/icons/stuysu.png"
                alt="Stuyvesant Student Union"
            />
            <h1
                className={`${display} mx-auto max-w-4xl text-[2.75rem] leading-[1.05] sm:text-[96px]`}
            >
                Welcome to
                <br />
                SU Applications
            </h1>
        </header>
    );
}
// fills the cream band while recruiting, in place of an empty My Applications
export const recruitImage = (settings: ApplySettings | null) =>
    settings?.hero_image_path
        ? supabase.storage.from("apply").getPublicUrl(settings.hero_image_path)
              .data.publicUrl
        : null;
export function RecruitBand({ settings }: { settings: ApplySettings }) {
    const image = recruitImage(settings);
    return (
        <div className="text-center">
            <h2
                className={`${display} mx-auto max-w-4xl text-3xl leading-tight sm:text-6xl`}
            >
                {settings.hero_title}
            </h2>
            {settings.hero_subtitle && (
                <p className="mx-auto mt-4 max-w-2xl whitespace-pre-line text-base font-medium leading-relaxed">
                    {settings.hero_subtitle}
                </p>
            )}
            {image && (
                <img
                    className="apply-recruit-image mx-auto mt-8 w-full max-w-6xl object-cover"
                    src={image}
                    alt=""
                />
            )}
        </div>
    );
}
