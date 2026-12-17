package com.fenglin.cloud.iam;

import com.fenglin.cloud.common.api.ApiResponse;
import com.fenglin.cloud.common.security.RequirePermission;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/api/auth/login")
    public ApiResponse<IamDtos.LoginResponse> login(@RequestBody IamDtos.LoginRequest request,
                                                    HttpServletRequest http) {
        return ApiResponse.ok(authService.login(request, ip(http)));
    }

    @PostMapping("/api/auth/switch-tenant")
    public ApiResponse<IamDtos.SwitchTenantResponse> switchTenant(
            @RequestBody IamDtos.SwitchTenantRequest request, HttpServletRequest http) {
        return ApiResponse.ok(authService.switchTenant(request.tenantId(), ip(http)));
    }

    @GetMapping("/api/auth/me")
    public ApiResponse<IamDtos.MeResponse> me() {
        return ApiResponse.ok(authService.me());
    }

    @GetMapping("/api/users")
    @RequirePermission({"tenant.user.read"})
    public ApiResponse<java.util.List<IamDtos.UserListItem>> users() {
        return ApiResponse.ok(authService.usersOfCurrentTenant());
    }

    private static String ip(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
