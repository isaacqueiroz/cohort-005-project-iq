// PROTOTYPE (throwaway): picks the variant and mounts it around the real pages.
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ProtoProvider, useProto } from "./store";
import { Switcher } from "./switcher";
import { VariantA } from "./variant-a";
import { VariantB } from "./variant-b";
import { VariantC } from "./variant-c";

export interface VariantProps {
  sidebar: (slots: { header?: React.ReactNode; nav?: React.ReactNode }) => React.ReactNode;
  children: React.ReactNode;
  inbox: boolean;
  setInbox: (open: boolean) => void;
}

const VARIANTS = {
  A: { name: "Bell, ask on Enrollment", Component: VariantA },
  B: { name: "Inbox page, never interrupts", Component: VariantB },
  C: { name: "Drawer, ask at the moment", Component: VariantC },
};

type Key = keyof typeof VARIANTS;
const isKey = (v: string | null): v is Key => v !== null && v in VARIANTS;

export function NotificationsPrototype({ sidebar, children }: Pick<VariantProps, "sidebar" | "children">) {
  return (
    <ProtoProvider>
      <Shell sidebar={sidebar}>{children}</Shell>
    </ProtoProvider>
  );
}

function Shell({ sidebar, children }: Pick<VariantProps, "sidebar" | "children">) {
  const location = useLocation();
  const navigate = useNavigate();
  const { reset } = useProto();
  const param = new URLSearchParams(location.search).get("variant");
  const [key, setKey] = useState<Key>(isKey(param) ? param : "A");
  const [inbox, setInbox] = useState(false);

  // Links inside the app drop ?variant, so remember the last one seen.
  useEffect(() => {
    if (isKey(param)) setKey(param);
  }, [param]);
  useEffect(() => setInbox(false), [location.pathname]);

  const keys = Object.keys(VARIANTS);
  const { Component } = VARIANTS[key];
  return (
    <>
      <Component key={key} sidebar={sidebar} inbox={inbox} setInbox={setInbox}>{children}</Component>
      <Switcher
        keys={keys}
        names={Object.values(VARIANTS).map((v) => v.name)}
        current={keys.indexOf(key)}
        onChange={(next) => {
          reset();
          setInbox(false);
          navigate(`${location.pathname}?variant=${next}`, { replace: true });
        }}
      />
    </>
  );
}
