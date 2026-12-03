import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  variant?: "default" | "primary" | "success" | "warning" | "destructive";
  className?: string;
}

const variantClasses: Record<string, string> = {
  default: "bg-card border-border",
  primary: "bg-primary/10 border-primary/20",
  success: "bg-success/10 border-success/20",
  warning: "bg-warning/10 border-warning/20",
  destructive: "bg-destructive/10 border-destructive/20",
};

const iconVariantClasses: Record<string, string> = {
  default: "text-muted-foreground",
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
};

export default function StatCard({ title, value, icon: Icon, variant = "default", className }: StatCardProps) {
  return (
    <div
      className={cn(
        "animate-fade-in rounded-[22px] border p-4 transition-all hover:scale-[1.02] md:rounded-[30px] md:p-6",
        variantClasses[variant],
        className
      )}
    >
      <div className="flex items-start justify-between gap-2 md:items-center">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground md:text-sm">{title}</p>
          <p className="mt-1 whitespace-nowrap text-lg font-bold text-foreground md:text-2xl lg:text-lg">{value}</p>
        </div>
        <div className={cn("hidden shrink-0 rounded-2xl bg-secondary p-3 sm:block lg:hidden", iconVariantClasses[variant])}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
