import RecipeForm from "@/components/production/recipe-form";

export const metadata = {
  title: "Recipe Builder | Manufacturing",
  description: "Create and define new production standard recipes",
};

export default function NewRecipePage() {
  return <RecipeForm showBackButton={false} />;
}
