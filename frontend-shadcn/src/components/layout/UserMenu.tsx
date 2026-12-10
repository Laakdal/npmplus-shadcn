import { IconLogout } from "@tabler/icons-react";
import { Button } from "src/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "src/components/ui/dropdown-menu";
import { useAuthState } from "src/context";
import { useUser } from "src/hooks";
import { intl, T } from "src/locale";
import { isAdmin } from "src/modules/Permissions";

export function UserMenu() {
	const { data: user } = useUser("me");
	const { logout } = useAuthState();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={<Button variant="ghost" size="icon" aria-label={intl.formatMessage({ id: "account" })} />}
			>
				<img src={user?.avatar || "/images/default-avatar.jpg"} alt="" className="size-6 rounded-full" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-52">
				<div className="px-2 py-1.5">
					<p className="truncate font-medium">{user?.nickname || user?.name}</p>
					<p className="text-xs text-muted-foreground">
						<T id={isAdmin(user?.roles) ? "role.admin" : "role.standard-user"} />
					</p>
				</div>
				<DropdownMenuSeparator />
				<DropdownMenuItem onClick={logout}>
					<IconLogout />
					<T id="user.logout" />
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
