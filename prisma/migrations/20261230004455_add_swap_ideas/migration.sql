-- CreateTable
CREATE TABLE "SwapIdeas" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "ideas" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SwapIdeas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SwapIdeas_key_key" ON "SwapIdeas"("key");

-- CreateIndex
CREATE INDEX "SwapIdeas_createdAt_idx" ON "SwapIdeas"("createdAt");
