import { SiteFrame } from "../../../components/site-frame";

export default function ConnectLayout({ children }: { children: React.ReactNode }) {
    return <SiteFrame>{children}</SiteFrame>;
}
