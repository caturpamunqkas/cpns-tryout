import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <ClipboardList className="size-4" aria-hidden />
              </span>
              <CardTitle className="text-lg">CPNS Tryout</CardTitle>
            </div>
            <Badge variant="secondary">Siap</Badge>
          </div>
          <CardDescription>
            Platform latihan soal dan simulasi CAT SKD — TWK, TIU, TKP.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/login" className={buttonVariants({ className: "h-10 w-full" })}>
            Masuk
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
