export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold tracking-tight">InkLog</h1>
          <p className="text-muted-foreground text-sm mt-1">The tattoo social platform</p>
        </div>
        {children}
      </div>
    </div>
  );
}
