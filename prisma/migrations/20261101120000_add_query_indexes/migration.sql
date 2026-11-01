-- CreateIndex
CREATE INDEX "Recipe_authorId_idx" ON "Recipe"("authorId");

-- CreateIndex
CREATE INDEX "RecipeImage_createdAt_idx" ON "RecipeImage"("createdAt");

-- CreateIndex
-- For finding who an invitation is for, which compares addresses in lower
-- case (lower("email") = the address invited). Prisma's schema can't describe
-- an index on an expression, so only this migration has it
CREATE INDEX "User_email_lower_idx" ON "User"(lower("email"));
