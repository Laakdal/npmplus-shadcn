import { IconLock, IconLogout, IconShieldLock, IconUser } from "@tabler/icons-react";
import { useState } from "react";
import { Button } from "src/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "src/components/ui/dropdown-menu";
import { useAuthState } from "src/context";
import { showChangePasswordDialog } from "src/dialogs/account/ChangePasswordDialog";
import { showTwoFactorDialog } from "src/dialogs/account/TwoFactorDialog";
import { showUserDialog } from "src/dialogs/user/UserDialog";
import { useUser } from "src/hooks";
import { intl, T } from "src/locale";
import { isAdmin } from "src/modules/Permissions";

const defaultAvatar = "/images/default-avatar.jpg";

export function UserMenu() {
	const { data: user } = useUser("me");
	const { logout } = useAuthState();
	const [broken, setBroken] = useState<string>();
	const avatar = user?.avatar && user.avatar !== broken ? user.avatar : defaultAvatar;

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={<Button variant="ghost" size="icon" aria-label={intl.formatMessage({ id: "account" })} />}
			>
				<img src={avatar} onError={() => setBroken(user?.avatar)} alt="" className="size-6 rounded-full" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-52">
				<div className="px-2 py-1.5">
					<p className="truncate font-medium">{user?.nickname || user?.name}</p>
					<p className="text-xs text-muted-foreground">
						<T id={isAdmin(user?.roles) ? "role.admin" : "role.standard-user"} />
					</p>
				</div>
				<DropdownMenuSeparator />
				<DropdownMenuItem disabled={!user} onClick={() => user && showUserDialog(user.id)}>
					<IconUser />
					<T id="user.edit-profile" />
				</DropdownMenuItem>
				<DropdownMenuItem onClick={showChangePasswordDialog}>
					<IconLock />
					<T id="user.change-password" />
				</DropdownMenuItem>
				<DropdownMenuItem onClick={showTwoFactorDialog}>
					<IconShieldLock />
					<T id="user.two-factor" />
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem onClick={logout}>
					<IconLogout />
					<T id="user.logout" />
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
