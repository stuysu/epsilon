import {
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { Tooltip } from "radix-ui";
import { useSnackbar } from "notistack";
import { supabase } from "../../../../lib/supabaseClient";
import UserContext from "../../../../contexts/UserContext";
import TextField from "../../../../components/ui/input/TextField";
import SelectField from "../../../../components/ui/input/SelectField";
import AsyncButton from "../../../../components/ui/buttons/AsyncButton";
import ContentDialog from "../../../../components/ui/overlays/ContentDialog";
import { PERMISSIONS, permissionLabel } from "../permissions";
import { useNavigate } from "react-router-dom";

type Grant = {
    id: number;
    permission: string;
    users: {
        id: number;
        first_name: string;
        last_name: string;
        email: string;
    } | null;
};

type Person = {
    id: number;
    name: string;
    email: string;
    grants: Grant[];
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const order = (value: string) => {
    const i = PERMISSIONS.findIndex((p) => p.value === value);
    return i === -1 ? PERMISSIONS.length : i;
};

const Permissions = () => {
    const user = useContext(UserContext);
    const { enqueueSnackbar } = useSnackbar();
    const navigate = useNavigate();
    const [grants, setGrants] = useState<Grant[] | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [filter, setFilter] = useState("");
    const [emailError, setEmailError] = useState("");
    const emailRef = useRef<HTMLInputElement>(null);
    const filterRef = useRef<HTMLInputElement>(null);
    const [email, setEmail] = useState("");
    const [permission, setPermission] = useState("CLUBS");
    const [removing, setRemoving] = useState<{
        person: Person;
        grant: Grant;
    } | null>(null);

    const load = useCallback(async () => {
        const { data, error } = await supabase
            .from("permissions")
            .select("id, permission, users(id, first_name, last_name, email)")
            .order("id")
            .returns<Grant[]>();
        if (error || !data) {
            setLoadFailed(true);
            return;
        }
        setLoadFailed(false);
        setGrants(data);
    }, []);

    useEffect(() => {
        // fetches; state is only set once the response arrives
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [load]);

    const people = useMemo(() => {
        const byUser = new Map<number, Person>();
        for (const grant of grants ?? []) {
            if (!grant.users) continue;
            const person = byUser.get(grant.users.id) ?? {
                id: grant.users.id,
                name: `${grant.users.first_name} ${grant.users.last_name}`,
                email: grant.users.email,
                grants: [],
            };
            person.grants.push(grant);
            byUser.set(person.id, person);
        }
        const list = [...byUser.values()];
        for (const person of list)
            person.grants.sort(
                (a, b) => order(a.permission) - order(b.permission),
            );
        return list.sort(
            (a, b) =>
                order(a.grants[0].permission) - order(b.grants[0].permission) ||
                a.name.localeCompare(b.name),
        );
    }, [grants]);

    const emailProblem = (value: string) =>
        !value.trim()
            ? "Enter their email."
            : !EMAIL.test(value.trim())
              ? "Enter a full email, like name@stuy.edu."
              : "";

    const add = async () => {
        const problem = emailProblem(email);
        if (problem) {
            setEmailError(problem);
            emailRef.current?.focus();
            return;
        }
        const address = email.trim().toLowerCase();
        const { data: found, error } = await supabase
            .from("users")
            .select("id")
            // stored emails may have capitals; escape ilike's wildcards
            .ilike("email", address.replace(/[\\%_]/g, "\\$&"))
            .limit(1)
            .maybeSingle();
        if (error) {
            enqueueSnackbar("Couldn't look up that email. Try again.", {
                variant: "error",
            });
            return;
        }
        if (!found) {
            setEmailError(
                "No Epsilon account uses this email. They need to sign in once first.",
            );
            return;
        }
        const existing = people.find((p) => p.id === found.id);
        if (
            permission !== "ADMIN" &&
            existing?.grants.some((g) => g.permission === "ADMIN")
        ) {
            setEmailError("Site admins already have every permission.");
            return;
        }
        if (existing?.grants.some((g) => g.permission === permission)) {
            setEmailError(
                `They already have the ${permissionLabel(permission)} permission.`,
            );
            return;
        }
        const { error: insertError } = await supabase
            .from("permissions")
            .insert({ user_id: found.id, permission });
        if (insertError) {
            enqueueSnackbar(
                insertError.code === "23505"
                    ? "They already have that permission."
                    : "Couldn't add the permission. Try again.",
                { variant: "error" },
            );
            return;
        }
        enqueueSnackbar(`${permissionLabel(permission)} permission added.`, {
            variant: "success",
        });
        setEmail("");
        await load();
    };

    const remove = async (grant: Grant) => {
        const { data, error } = await supabase
            .from("permissions")
            .delete()
            .eq("id", grant.id)
            .select("id");
        if (!error && !data?.length) {
            enqueueSnackbar(
                "Permission removal wasn’t confirmed. Check your access and the current list.",
                { variant: "warning" },
            );
            await load();
            return;
        }
        if (error) {
            enqueueSnackbar(
                error.message.includes("at least one admin")
                    ? "The site needs at least one admin."
                    : "Couldn't remove the permission.",
                { variant: "error" },
            );
            return;
        }
        enqueueSnackbar(
            `${permissionLabel(grant.permission)} permission removed.`,
            { variant: "success" },
        );
        setRemoving(null);
        // without ADMIN this page is closed to them
        if (
            grant.permission === "ADMIN" &&
            grant.users?.email.toLowerCase() === user.email.toLowerCase()
        ) {
            navigate("/", { replace: true });
            window.location.reload();
            return;
        }
        await load();
    };

    const query = filter.trim().toLowerCase();
    const shown = query
        ? people.filter(
              (p) =>
                  p.name.toLowerCase().includes(query) ||
                  p.email.toLowerCase().includes(query) ||
                  p.grants.some((g) =>
                      permissionLabel(g.permission)
                          .toLowerCase()
                          .includes(query),
                  ),
          )
        : people;

    const isSelf = (person: Person) =>
        person.email.toLowerCase() === user.email.toLowerCase();

    let list;
    if (loadFailed)
        list = (
            <div className="p-4">
                <p>Couldn't load permissions.</p>
                <AsyncButton sx={{ marginTop: 12 }} onClick={() => load()}>
                    Try Again
                </AsyncButton>
            </div>
        );
    else if (grants === null)
        list = (
            <ul aria-busy="true" aria-label="Loading permissions">
                {[0, 1, 2].map((i) => (
                    <li
                        key={i}
                        className="flex items-center justify-between gap-3 p-4 border-t border-divider first:border-t-0"
                    >
                        <div className="space-y-2">
                            <div className="h-4 w-36 rounded bg-layer-2" />
                            <div className="h-3 w-48 rounded bg-layer-2" />
                        </div>
                        <div className="h-7 w-24 rounded-full bg-layer-2" />
                    </li>
                ))}
            </ul>
        );
    else if (!shown.length)
        list = (
            <div className="p-4">
                <p>No one matches “{filter.trim()}”.</p>
                <AsyncButton
                    sx={{ marginTop: 12 }}
                    onClick={() => {
                        setFilter("");
                        filterRef.current?.focus();
                    }}
                >
                    Clear Filter
                </AsyncButton>
            </div>
        );
    else
        list = (
            <ul className="divide-y divide-divider">
                {shown.map((person) => (
                    <li
                        key={person.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                        <div className="min-w-0">
                            <p className="important">
                                {person.name}
                                {isSelf(person) ? " (you)" : ""}
                            </p>
                            <p className="text-sm break-all">{person.email}</p>
                        </div>
                        <ul
                            className="flex flex-wrap gap-2"
                            aria-label={`${person.name}'s permissions`}
                        >
                            {person.grants.map((grant) => {
                                const label = `Remove ${permissionLabel(grant.permission)} from ${person.name}`;
                                return (
                                    <li
                                        key={grant.id}
                                        className="inline-flex items-center gap-1 rounded-full bg-layer-2 pl-3 pr-1 py-1 text-sm text-typography-1"
                                    >
                                        {permissionLabel(grant.permission)}
                                        <Tooltip.Root>
                                            <Tooltip.Trigger asChild>
                                                <button
                                                    type="button"
                                                    className="touch-target grid place-items-center rounded-full w-6 h-6 hover:bg-layer-3 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-typography-1"
                                                    aria-label={label}
                                                    onClick={() =>
                                                        setRemoving({
                                                            person,
                                                            grant,
                                                        })
                                                    }
                                                >
                                                    <i
                                                        className="bx bx-x text-lg"
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                            </Tooltip.Trigger>
                                            <Tooltip.Portal>
                                                <Tooltip.Content
                                                    sideOffset={6}
                                                    className="z-50 rounded-md bg-layer-3 px-2 py-1 text-xs text-typography-1 shadow-control"
                                                >
                                                    {label}
                                                </Tooltip.Content>
                                            </Tooltip.Portal>
                                        </Tooltip.Root>
                                    </li>
                                );
                            })}
                        </ul>
                    </li>
                ))}
            </ul>
        );

    return (
        <Tooltip.Provider delayDuration={300}>
            <div className="w-full p-4 sm:p-12">
                <h1>Permissions</h1>
                <hr className="border-divider" />

                <section aria-labelledby="add-permission" className="mb-10">
                    <h2 id="add-permission" className="mb-4">
                        Add a permission
                    </h2>
                    <div className="flex flex-wrap items-start gap-4">
                        <div className="w-full sm:w-80">
                            <TextField
                                label="Student or staff email"
                                type="email"
                                autoComplete="off"
                                inputRef={emailRef}
                                value={email}
                                fullWidth
                                error={Boolean(emailError)}
                                helperText={emailError || undefined}
                                onChange={(event) => {
                                    setEmail(event.target.value);
                                    setEmailError("");
                                }}
                                onBlur={() => {
                                    if (email.trim())
                                        setEmailError(emailProblem(email));
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter") void add();
                                }}
                            />
                        </div>
                        <div className="w-full sm:w-80">
                            <SelectField
                                label="Permission"
                                value={permission}
                                onChange={(value) => {
                                    setPermission(value);
                                    setEmailError("");
                                }}
                                fullWidth
                                options={PERMISSIONS.map((p) => ({
                                    value: p.value,
                                    label: p.label,
                                }))}
                            />
                        </div>
                        <AsyncButton
                            isPrimary
                            onClick={add}
                            sx={{ marginTop: 8 }}
                        >
                            Add Permission
                        </AsyncButton>
                    </div>
                </section>

                <section aria-labelledby="people-with-permissions">
                    <div className="flex flex-wrap items-end justify-between gap-4 mb-3 max-w-[90ch]">
                        <h2 id="people-with-permissions">People</h2>
                        {people.length > 5 && (
                            <div className="w-full sm:w-72">
                                <TextField
                                    label="Filter by name, email or permission"
                                    inputRef={filterRef}
                                    value={filter}
                                    fullWidth
                                    onChange={(event) =>
                                        setFilter(event.target.value)
                                    }
                                />
                            </div>
                        )}
                    </div>
                    <div className="rounded-xl border border-divider bg-layer-1 max-w-[90ch]">
                        {list}
                    </div>
                </section>

                <ContentDialog
                    title={
                        removing
                            ? `Remove ${permissionLabel(removing.grant.permission)} from ${removing.person.name}?`
                            : ""
                    }
                    open={Boolean(removing)}
                    onClose={() => setRemoving(null)}
                    actions={
                        <>
                            <AsyncButton onClick={() => setRemoving(null)}>
                                Cancel
                            </AsyncButton>
                            <AsyncButton
                                color="error"
                                onClick={async () => {
                                    if (removing) await remove(removing.grant);
                                }}
                            >
                                Remove Permission
                            </AsyncButton>
                        </>
                    }
                >
                    {removing && (
                        <p>
                            {isSelf(removing.person) &&
                            removing.grant.permission === "ADMIN"
                                ? "You'll lose access to this page right away."
                                : "A site admin can add it back anytime."}
                        </p>
                    )}
                </ContentDialog>
            </div>
        </Tooltip.Provider>
    );
};

export default Permissions;
