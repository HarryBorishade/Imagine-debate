import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/lib/site";

type BrandLinkProps = {
  href?: string;
  className?: string;
  nameClassName?: string;
};

export function BrandLink({ href = "/", className = "", nameClassName }: BrandLinkProps) {
  return (
    <Link
      href={href}
      className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-base font-semibold tracking-tight text-cream sm:text-lg ${className}`}
    >
      <Image src="/icon-192.png" alt="" width={36} height={36} />
      <span className={nameClassName}>{SITE.name}</span>
    </Link>
  );
}
